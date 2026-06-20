"use client";

import { useState, useEffect, createContext, useContext } from "react";
import { db, handleFirestoreError, OperationType } from "@/lib/firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Lock, KeyRound, Smartphone, ShieldCheck, RefreshCw, AlertCircle, Laptop } from "lucide-react";

const STORAGE_CODE_KEY = "sk_active_code";
const STORAGE_ADMIN_KEY = "sk_admin_mode";
const DEVICE_ID_KEY = "sk_device_id";

interface ActivationSystemContextType {
  isActivated: boolean;
  isAdmin: boolean;
  deviceId: string;
  activeCode: string;
  logoutAdmin: () => void;
  loginAdmin: (pin: string) => boolean;
  revalidate: () => Promise<boolean>;
}

const ActivationSystemContext = createContext<ActivationSystemContextType | null>(null);

export function useActivation() {
  const context = useContext(ActivationSystemContext);
  if (!context) {
    throw new Error("useActivation must be used within ActivationSystemProvider");
  }
  return context;
}

export function ActivationSystem({ children }: { children: React.ReactNode }) {
  const [isActivated, setIsActivated] = useState<boolean | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [deviceId, setDeviceId] = useState<string>("");
  const [activeCode, setActiveCode] = useState<string>("");
  
  // Input fields
  const [inputCode, setInputCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Admin login overlay/prompt state
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminPin, setAdminPin] = useState("");
  const [adminError, setAdminError] = useState("");

  const { toast } = useToast();

  // Initialize client terminal signature
  useEffect(() => {
    let devId = localStorage.getItem(DEVICE_ID_KEY);
    if (!devId) {
      devId = "DEV-" + Math.random().toString(36).substring(2, 10).toUpperCase() + "-" + Math.random().toString(36).substring(2, 6).toUpperCase();
      localStorage.setItem(DEVICE_ID_KEY, devId);
    }
    setDeviceId(devId);

    const storedCode = localStorage.getItem(STORAGE_CODE_KEY);
    if (storedCode) {
      setActiveCode(storedCode);
    }

    const adminMode = localStorage.getItem(STORAGE_ADMIN_KEY) === "true";
    setIsAdmin(adminMode);
  }, []);

  // Securely fetch server timestamp to avoid system date manipulation
  const getSecureTime = async (): Promise<number> => {
    try {
      const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
      const res = await fetch(`${baseUrl}/api/time`);
      if (res.ok) {
        const data = await res.json();
        return data.timestamp;
      }
    } catch (e) {
      console.warn("Failed to fetch secure time, utilizing local fallback timestamp:", e);
    }
    return Date.now(); // Fallback to current time on failure
  };

  // Perform full security validation against live Firestore DB
  const validateAccessCode = async (code: string, currentDeviceId: string): Promise<{
    valid: boolean;
    reason: string;
    shouldClear: boolean;
    userName?: string | null;
    validityDays?: number | null;
  }> => {
    if (!code) return { valid: false, reason: "No active code found.", shouldClear: true };
    
    try {
      const secureNow = await getSecureTime();
      const docRef = doc(db, "activations", code.toUpperCase());
      
      // Retrieves activation document from live Firestore database (managed with persistent local cache support)
      let docSnap;
      try {
        docSnap = await getDoc(docRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `activations/${code.toUpperCase()}`);
        throw err;
      }
      
      if (!docSnap.exists()) {
        return { valid: false, reason: "Activation code does not exist in registry.", shouldClear: true };
      }

      const data = docSnap.data();
      const status = data.status;
      const expiry = data.expiryDate;
      const boundDevice = data.deviceId;
      const uName = data.userName || null;
      const vDays = data.validityDays || 30;

      // Status Checks
      if (status === "Blocked") {
        return { valid: false, reason: "This activation code is Blocked by an administrator.", shouldClear: true };
      }
      if (status === "Disabled") {
        return { valid: false, reason: "This activation code has been Disabled.", shouldClear: true };
      }

      // First time activation binding
      if (!boundDevice) {
        const validityMs = vDays * 24 * 60 * 60 * 1000;
        try {
          await updateDoc(docRef, {
            deviceId: currentDeviceId,
            activatedAt: secureNow,
            expiryDate: secureNow + validityMs,
            status: "Active",
            updatedAt: secureNow,
            lastVerifiedAt: secureNow
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `activations/${code.toUpperCase()}`);
          throw err;
        }
        return { valid: true, reason: "", shouldClear: false, userName: uName, validityDays: vDays };
      }

      // Check device fingerprint matching
      if (boundDevice !== currentDeviceId) {
        return { valid: false, reason: "This code is locked to another computer hardware signature.", shouldClear: false };
      }

      // Expiry checks
      if (expiry && secureNow >= expiry) {
        // Automatically label status as Expired in database
        try {
          await updateDoc(docRef, {
            status: "Expired",
            updatedAt: secureNow
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `activations/${code.toUpperCase()}`);
          throw err;
        }
        return { valid: false, reason: "Activation expired. Please enter a new activation code.", shouldClear: true };
      }

      if (status === "Expired") {
        return { valid: false, reason: "Activation expired. Please enter a new activation code.", shouldClear: true };
      }

      // Update last verified timestamp
      try {
        await updateDoc(docRef, {
          lastVerifiedAt: secureNow,
          updatedAt: secureNow
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `activations/${code.toUpperCase()}`);
        throw err;
      }

      return { valid: true, reason: "", shouldClear: false, userName: uName, validityDays: vDays };
    } catch (e) {
      console.error("Firestore verification error: ", e);
      return { valid: false, reason: "Verification failed. Please check your network connection.", shouldClear: false };
    }
  };

  // Perform startup validation
  useEffect(() => {
    if (!deviceId) return;

    const startupCheck = async () => {
      const storedCode = localStorage.getItem(STORAGE_CODE_KEY);
      if (!storedCode) {
        setIsActivated(false);
        return;
      }

      const result = await validateAccessCode(storedCode, deviceId);
      if (result.valid) {
        setIsActivated(true);
      } else {
        if (result.shouldClear) {
          localStorage.removeItem(STORAGE_CODE_KEY);
          setActiveCode("");
        }
        setIsActivated(false);
        toast({
          title: "Access Revoked",
          description: result.reason,
          variant: "destructive"
        });
      }
    };

    startupCheck();
  }, [deviceId, toast]);

  // Real-time periodic validation (run every 40 seconds)
  useEffect(() => {
    if (!isActivated || !activeCode || !deviceId) return;

    const interval = setInterval(async () => {
      const result = await validateAccessCode(activeCode, deviceId);
      if (!result.valid) {
        if (result.shouldClear) {
          localStorage.removeItem(STORAGE_CODE_KEY);
          setActiveCode("");
        }
        setIsActivated(false);
        toast({
          title: "Session Terminated",
          description: result.reason,
          variant: "destructive"
        });
      }
    }, 40 * 1000);

    return () => clearInterval(interval);
  }, [isActivated, activeCode, deviceId, toast]);

  // Handle Manual Activation
  const handleActivate = async () => {
    if (!inputCode.trim()) {
      setErrorMsg("Please enter a valid activation code.");
      return;
    }

    setVerifying(true);
    setErrorMsg("");
    setSuccessMsg("");

    const targetCode = inputCode.trim().toUpperCase();
    const result = await validateAccessCode(targetCode, deviceId);

    if (result.valid) {
      localStorage.setItem(STORAGE_CODE_KEY, targetCode);
      setActiveCode(targetCode);
      setIsActivated(true);
      const userDisplayName = result.userName || "Subscriber";
      const customizedSuccess = result.userName 
        ? `Welcome, ${result.userName}! Login successful.`
        : "System successfully activated!";
      
      setSuccessMsg(customizedSuccess);
      
      toast({
        title: "Login Successful",
        description: result.userName 
          ? `Welcome, ${result.userName}! Your custom access is verified and active for ${result.validityDays || 30} days.`
          : `Activation successful! Your ${result.validityDays || 30}-day secure access window is active.`,
      });
    } else {
      setErrorMsg(result.reason);
    }
    setVerifying(false);
  };

  // Handle Secret Developer/Admin Login (PIN: ROYAL_ADMIN_2026)
  const handleAdminVerify = () => {
    if (adminPin === "ROYAL_ADMIN_2026") {
      localStorage.setItem(STORAGE_ADMIN_KEY, "true");
      setIsAdmin(true);
      setShowAdminLogin(false);
      setAdminPin("");
      setAdminError("");
      toast({
        title: "Authenticated",
        description: "Admin session granted."
      });
    } else {
      setAdminError("Invalid Admin Passkey.");
    }
  };

  const loginAdmin = (pin: string): boolean => {
    if (pin === "ROYAL_ADMIN_2026") {
      localStorage.setItem(STORAGE_ADMIN_KEY, "true");
      setIsAdmin(true);
      toast({
        title: "Authenticated",
        description: "Admin session granted."
      });
      return true;
    }
    return false;
  };

  const logoutAdmin = () => {
    localStorage.removeItem(STORAGE_ADMIN_KEY);
    setIsAdmin(false);
    toast({
      title: "Logged Out",
      description: "Admin session closed."
    });
  };

  const revalidate = async (): Promise<boolean> => {
    if (!activeCode || !deviceId) return false;
    const result = await validateAccessCode(activeCode, deviceId);
    if (!result.valid) {
      setIsActivated(false);
      return false;
    }
    return true;
  };

  // Prevent flash of content during loading
  if (isActivated === null && deviceId === "") {
    return (
      <div className="min-h-screen bg-[#0d0f14] flex items-center justify-center p-4">
        <RefreshCw className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  // Render Protected Application once Activated or Admin
  if (isActivated || isAdmin) {
    return (
      <ActivationSystemContext.Provider value={{ isActivated: !!isActivated, isAdmin, deviceId, activeCode, logoutAdmin, loginAdmin, revalidate }}>
        {children}
      </ActivationSystemContext.Provider>
    );
  }

  // Otherwise, display secure activation/renewal screen
  return (
    <div className="min-h-screen bg-[#0b0c10] flex items-center justify-center p-4 selection:bg-primary selection:text-black">
      <div className="w-full max-w-md relative">
        {/* Subtle glow layers */}
        <div className="absolute -top-12 -left-12 w-48 h-48 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

        <Card className="w-full border-primary/20 shadow-2xl bg-[#12141c] text-slate-100">
          <CardHeader className="text-center pt-8">
            <div className="mx-auto bg-primary/10 w-16 h-16 rounded-full flex items-center justify-center mb-4 border border-primary/30">
              <Lock className="w-8 h-8 text-primary" />
            </div>
            <CardTitle className="text-3xl font-black text-primary tracking-tight uppercase">SYSTEM LOCKED</CardTitle>
            <CardDescription className="text-slate-400 mt-2 text-sm">
              Please enter a valid monthly activation code to access the terminal.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 px-6">
            <div className="space-y-4">
              <div className="relative">
                <KeyRound className="absolute left-3 top-3.5 h-4 w-4 text-slate-400 z-10" />
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder="CODE e.g. SK-XXXX-XXXX"
                  className="pl-10 h-12 text-md uppercase tracking-wider font-mono bg-[#1b1e2b] border-slate-700 text-slate-100 focus-visible:ring-primary focus-visible:border-primary"
                  value={inputCode}
                  onChange={(e) => setInputCode(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !verifying && handleActivate()}
                  disabled={verifying}
                />
              </div>

              <div className="flex items-center space-x-2 px-1">
                <Checkbox 
                  id="show-password" 
                  checked={showPassword} 
                  onCheckedChange={(checked) => setShowPassword(!!checked)} 
                  className="border-slate-600 data-[state=checked]:bg-primary data-[state=checked]:text-black"
                />
                <Label 
                  htmlFor="show-password" 
                  className="text-xs font-semibold leading-none cursor-pointer text-slate-400 select-none hover:text-slate-200 transition-colors"
                >
                  Show activation code
                </Label>
              </div>
            </div>

            {/* Error & Success indicators */}
            {errorMsg && (
              <div className="p-3 bg-red-950/40 border border-red-500/20 rounded-lg flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span className="text-xs text-red-300 leading-normal font-semibold">{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3 bg-emerald-950/40 border border-emerald-500/20 rounded-lg flex items-start gap-2.5 animate-pulse">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span className="text-xs text-emerald-300 leading-normal font-semibold">{successMsg}</span>
              </div>
            )}

            <Button 
              onClick={handleActivate} 
              className="w-full h-12 text-md font-black tracking-wider text-black bg-primary hover:bg-primary-hover active:scale-[0.99] transition-all"
              variant="default"
              disabled={verifying}
            >
              {verifying ? (
                <div className="flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  VERIFYING SYSTEM...
                </div>
              ) : "ACTIVATE NOW"}
            </Button>

            <div className="flex items-center justify-between pt-1 text-[10px] text-slate-500 uppercase font-mono tracking-wider">
              <span className="flex items-center gap-1"><Laptop className="w-3.5 h-3.5" /> FINGERPRINT: <b className="text-slate-400">{deviceId.substring(0, 12)}</b></span>
              <span>UTC TIMELINE SECURED</span>
            </div>
          </CardContent>

          {/* Admin Toggle Gate */}
          <CardFooter className="flex flex-col gap-4 border-t border-slate-800/60 pt-4 bg-[#10121a]">
            {showAdminLogin ? (
              <div className="w-full space-y-3 p-3 bg-slate-900/60 rounded-lg border border-slate-800 animate-fade-in">
                <div className="text-xs font-black text-slate-300 flex items-center justify-between">
                  <span>ENTER ADMIN PIN-ACCESS</span>
                  <button className="text-red-400 text-[10px]" onClick={() => { setShowAdminLogin(false); setAdminPin(""); setAdminError(""); }}>Cancel</button>
                </div>
                <div className="flex gap-2">
                  <Input 
                    type="password" 
                    placeholder="Enter Admin Pin" 
                    value={adminPin} 
                    onChange={e => setAdminPin(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAdminVerify()}
                    className="h-9 text-xs bg-[#12141c] border-slate-700 text-slate-100"
                  />
                  <Button onClick={handleAdminVerify} size="sm" className="h-9 text-xs bg-primary text-black font-bold">Verify</Button>
                </div>
                {adminError && <p className="text-[10px] text-red-400 font-bold">{adminError}</p>}
              </div>
            ) : (
              <button 
                onClick={() => setShowAdminLogin(true)}
                className="text-[10px] text-slate-500 hover:text-primary transition-all font-semibold uppercase tracking-widest text-center mx-auto"
              >
                Access Admin Terminal
              </button>
            )}
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
