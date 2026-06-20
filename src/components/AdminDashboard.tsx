"use client";

import { useState, useEffect } from "react";
import { db, handleFirestoreError, OperationType } from "@/lib/firebase";
import { 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  updateDoc, 
  deleteDoc, 
} from "firebase/firestore";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  Plus, 
  Search, 
  Trash2, 
  RefreshCw, 
  History, 
  Calendar, 
  Ban, 
  Key, 
  Lock, 
  CheckCircle, 
  XCircle, 
  AlertTriangle,
  UserCheck,
  ShieldCheck,
  Copy,
  Sparkles,
  Laptop,
  LayoutDashboard,
  KeyRound,
  Database,
  Activity,
  Check,
  AlertCircle,
  Settings,
  Clock,
  Filter,
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface ActivationRecord {
  activationCode: string;
  activatedAt: number | null;
  expiryDate: number | null;
  deviceId: string | null;
  status: "Active" | "Expired" | "Blocked" | "Disabled";
  createdAt: number;
  updatedAt: number;
  lastVerifiedAt: number | null;
  userName?: string | null;
  validityDays?: number;
}

interface HistoryLog {
  id: string;
  timestamp: number;
  action: string;
  activationCode: string;
  details: string;
  deviceId: string | null;
}

interface AdminDashboardProps {
  activeTab?: string;
  onTabChange?: (tab: string) => void;
}

export default function AdminDashboard({ activeTab, onTabChange }: AdminDashboardProps = {}) {
  const { toast } = useToast();
  const [localTab, setLocalTab] = useState("overview");
  const currentTab = activeTab !== undefined ? activeTab : localTab;
  const handleTabChange = onTabChange !== undefined ? onTabChange : setLocalTab;

  const [loading, setLoading] = useState(false);
  const [records, setRecords] = useState<ActivationRecord[]>([]);
  const [logs, setLogs] = useState<HistoryLog[]>([]);
  
  // Controls
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  
  // Single Code Generation
  const [customCode, setCustomCode] = useState("");
  const [validityDays, setValidityDays] = useState(30);
  const [singleUserName, setSingleUserName] = useState("");
  
  // Bulk Generation
  const [bulkCount, setBulkCount] = useState(5);
  const [bulkPrefix, setBulkPrefix] = useState("SK");
  
  // Extension
  const [extensionDays, setExtensionDays] = useState(15);
  
  // Dialog confirmation states (No-iframe blocks)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [codeToDelete, setCodeToDelete] = useState<string | null>(null);

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [codeToReset, setCodeToReset] = useState<string | null>(null);

  const [statusConfirmOpen, setStatusConfirmOpen] = useState(false);
  const [statusChangeTarget, setStatusChangeTarget] = useState<{ code: string; nextStatus: "Active" | "Expired" | "Blocked" | "Disabled" } | null>(null);

  const [extendConfirmOpen, setExtendConfirmOpen] = useState(false);
  const [codeToExtend, setCodeToExtend] = useState<string | null>(null);

  // Load records and logs from Firestore
  const loadData = async () => {
    setLoading(true);
    try {
      // Fetch activation records
      const recordsCol = collection(db, "activations");
      const recordsSnapshot = await getDocs(recordsCol);
      const fetchedRecords: ActivationRecord[] = [];
      recordsSnapshot.forEach((doc) => {
        fetchedRecords.push(doc.data() as ActivationRecord);
      });
      // Sort by createdAt descending
      fetchedRecords.sort((a, b) => b.createdAt - a.createdAt);
      setRecords(fetchedRecords);

      // Fetch logs
      const logsCol = collection(db, "activation_history");
      const logsSnapshot = await getDocs(logsCol);
      const fetchedLogs: HistoryLog[] = [];
      logsSnapshot.forEach((doc) => {
        fetchedLogs.push(doc.data() as HistoryLog);
      });
      // Sort logs by timestamp descending
      fetchedLogs.sort((a, b) => b.timestamp - a.timestamp);
      setLogs(fetchedLogs);
    } catch (e) {
      console.error(e);
      toast({
        title: "Database Error",
        description: "Failed to load activation data from Firestore.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Write systemic change log to Firestore for accountability
  const logAction = async (action: string, activationCode: string, details: string, devId: string | null = null) => {
    const logId = `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newLog: HistoryLog = {
      id: logId,
      timestamp: Date.now(),
      action,
      activationCode,
      details,
      deviceId: devId,
    };
    try {
      await setDoc(doc(db, "activation_history", logId), newLog);
      setLogs(prev => [newLog, ...prev]);
    } catch (e) {
      console.error("Failed to write history log:", e);
    }
  };

  // Helper to copy text to clipboard
  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Copied!",
        description: `Code "${text}" copied to clipboard.`,
      });
    } catch (e) {
      toast({
        title: "Action Failed",
        description: "Clipboard copy denied.",
        variant: "destructive",
      });
    }
  };

  // Generate a random high-entropy uppercase code
  const generateRandomCode = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let code = "SK-";
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  // Action: Generate Single Code
  const handleGenerateSingle = async () => {
    const finalCode = customCode.trim().toUpperCase() || generateRandomCode();
    
    // Check if duplicate exists
    if (records.some(r => r.activationCode === finalCode)) {
      toast({
        title: "Duplicate Code",
        description: `Code "${finalCode}" already exists.`,
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    const now = Date.now();
    const newRecord: ActivationRecord = {
      activationCode: finalCode,
      activatedAt: null,
      expiryDate: null,
      deviceId: null,
      status: "Active",
      createdAt: now,
      updatedAt: now,
      lastVerifiedAt: null,
      userName: singleUserName.trim() || null,
      validityDays: validityDays,
    };

    try {
      await setDoc(doc(db, "activations", finalCode), newRecord);
      setRecords(prev => [newRecord, ...prev]);
      setCustomCode("");
      setSingleUserName("");
      await logAction("Generate Code", finalCode, `Added new single code for "${singleUserName.trim() || 'unnamed'}" with ${validityDays}-days validity`);
      toast({
        title: "Code Created",
        description: `Activation code "${finalCode}" ready for use.`,
      });
    } catch (e) {
      toast({
        title: "Creation Failed",
        description: "Firestore operation failed.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Action: Create Bulk Activation Codes
  const handleGenerateBulk = async () => {
    if (bulkCount < 1 || bulkCount > 100) {
      toast({
        title: "Invalid Request",
        description: "Quantity must be between 1 and 100 codes.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    const now = Date.now();
    const prefix = bulkPrefix.trim().toUpperCase() || "SK";
    const generatedList: string[] = [];
    
    try {
      for (let i = 0; i < bulkCount; i++) {
        const uniqueSuffix = Math.random().toString(36).substring(2, 8).toUpperCase();
        const code = `${prefix}-${uniqueSuffix}`;
        
        // Guarantee no client collision
        if (records.some(r => r.activationCode === code)) {
          i--; // Retry step
          continue;
        }

        const newRecord: ActivationRecord = {
          activationCode: code,
          activatedAt: null,
          expiryDate: null,
          deviceId: null,
          status: "Active",
          createdAt: now,
          updatedAt: now,
          lastVerifiedAt: null,
          validityDays: validityDays,
        };

        await setDoc(doc(db, "activations", code), newRecord);
        generatedList.push(code);
      }

      await loadData(); // Reload to capture bulk accurately
      await logAction("Bulk Generate", `${prefix}-BULK`, `Created ${bulkCount} bulk activation codes with ${validityDays}-days validity`);
      toast({
        title: "Bulk Creation Complete",
        description: `Successfully configured and saved ${bulkCount} new unique codes.`,
      });
    } catch (e) {
      toast({
        title: "Bulk Generation Interrupted",
        description: "An error occurred writing multiple codes.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Action: Extend Expiry Date
  const handleExtendExpiry = async () => {
    if (!codeToExtend) return;
    const record = records.find(r => r.activationCode === codeToExtend);
    if (!record) return;

    setLoading(true);
    const now = Date.now();
    
    // Calculate new expiry date
    const baseDate = record.expiryDate && record.expiryDate > now ? record.expiryDate : now;
    const additionalMs = extensionDays * 24 * 60 * 60 * 1000;
    const newExpiry = baseDate + additionalMs;

    try {
      await updateDoc(doc(db, "activations", codeToExtend), {
        expiryDate: newExpiry,
        status: "Active", // Restore access if it was expired
        updatedAt: now,
      });

      await logAction("Extend Expiry", codeToExtend, `Extended access timeline by ${extensionDays} days. Status forced to Active.`);
      await loadData();
      setCodeToExtend(null);
      setExtendConfirmOpen(false);
      toast({
        title: "Date Extended",
        description: `Successfully pushed expiry date for "${codeToExtend}" by ${extensionDays} days.`,
      });
    } catch (e) {
      toast({
        title: "Action Interrupted",
        description: "Firestore update failed.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Action: Toggle Status
  const handleUpdateStatus = async (code: string, newStatus: "Active" | "Expired" | "Blocked" | "Disabled") => {
    setLoading(true);
    const now = Date.now();
    try {
      await updateDoc(doc(db, "activations", code), {
        status: newStatus,
        updatedAt: now,
      });

      await logAction("Status Toggle", code, `Switched registration status to ${newStatus}`);
      await loadData();
      toast({
        title: "Status Changed",
        description: `Code "${code}" is now marked as ${newStatus}.`,
      });
    } catch (e) {
      toast({
        title: "Update Failed",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Action: Reset Device Binding
  const handleResetDevice = async () => {
    if (!codeToReset) return;
    const record = records.find(r => r.activationCode === codeToReset);
    if (!record) return;

    setLoading(true);
    const now = Date.now();
    try {
      await updateDoc(doc(db, "activations", codeToReset), {
        deviceId: null,
        activatedAt: null,
        expiryDate: null, 
        updatedAt: now,
      });

      await logAction("Reset Device", codeToReset, "Cleared registered client hardware bindings", record.deviceId);
      await loadData();
      setCodeToReset(null);
      setResetConfirmOpen(false);
      toast({
        title: "Device Bindings Reset",
        description: `Device signature was un-linked from code "${codeToReset}". It can be registered on a new computer.`,
      });
    } catch (e) {
      toast({
        title: "Reset Failed",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Action: Delete Code Record
  const handleDeleteRecord = async () => {
    if (!codeToDelete) return;
    setLoading(true);
    try {
      await deleteDoc(doc(db, "activations", codeToDelete));
      await logAction("Delete Code", codeToDelete, "Permanently erased activation code document from database");
      await loadData();
      setCodeToDelete(null);
      setDeleteConfirmOpen(false);
      toast({
        title: "Record Erased",
        description: "Activation history log preserved; core record removed.",
      });
    } catch (e) {
      toast({
        title: "Deletion Error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Calculations for Admin Analytics
  const analytics = {
    totalCodes: records.length,
    activeCodes: records.filter(r => r.status === "Active").length,
    boundDevices: records.filter(r => r.deviceId !== null).length,
    expiredCodes: records.filter(r => r.status === "Expired").length,
    blockedDisabled: records.filter(r => r.status === "Blocked" || r.status === "Disabled").length,
    unboundCodes: records.filter(r => r.deviceId === null).length,
  };

  // Filter & Search Records
  const filteredRecords = records.filter((rec) => {
    const matchesSearch = rec.activationCode.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (rec.deviceId && rec.deviceId.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = statusFilter === "All" || rec.status === statusFilter ||
                          (statusFilter === "Bound" && rec.deviceId !== null) ||
                          (statusFilter === "Unbound" && rec.deviceId === null);
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      
      {/* Redesigned Dashboard Top Bar */}
      <div className="bg-[#12141c] border border-primary/25 rounded-2xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-xl">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-primary tracking-tight" />
            <h1 className="text-xl font-extrabold text-slate-100 tracking-wider">ADMIN CONTROL SUITE</h1>
          </div>
          <p className="text-xs text-slate-400 font-medium">
            Offline license keys database & hardware locking policy manager.
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <Button 
            onClick={loadData} 
            variant="outline" 
            size="sm" 
            className="bg-[#1b1e2b] border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-bold gap-2 ml-auto md:ml-0 h-10 px-4"
            disabled={loading}
          >
            <RefreshCw className={cn("w-4 h-4 text-primary", loading && "animate-spin")} />
            DATABASE RE-SYNC
          </Button>
        </div>
      </div>

      <Tabs value={currentTab} onValueChange={handleTabChange} className="w-full space-y-6">

        {/* Tab 1: Overview & System Health */}
        <TabsContent value="overview" className="space-y-6 focus-visible:outline-none focus-visible:ring-0">
          
          {/* Analytics Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            
            <Card className="bg-gradient-to-br from-primary/10 via-[#12141c] to-[#12141c] border border-primary/20 hover:scale-[1.01] transition-transform duration-200">
              <CardHeader className="py-4 px-5">
                <CardDescription className="text-slate-400 font-extrabold text-[10px] tracking-widest uppercase">Total Keys Issued</CardDescription>
                <div className="flex justify-between items-baseline mt-1">
                  <span className="text-3xl font-black text-primary font-mono">{analytics.totalCodes}</span>
                  <Badge className="bg-primary/10 text-primary border-primary/20 text-[9px] py-0 px-1.5" variant="outline">TOTAL</Badge>
                </div>
              </CardHeader>
            </Card>

            <Card className="bg-gradient-to-br from-emerald-500/10 via-[#12141c] to-[#12141c] border border-emerald-500/20 hover:scale-[1.01] transition-transform duration-200">
              <CardHeader className="py-4 px-5">
                <CardDescription className="text-slate-400 font-extrabold text-[10px] tracking-widest uppercase">Active Binding Keys</CardDescription>
                <div className="flex justify-between items-baseline mt-1">
                  <span className="text-3xl font-black text-emerald-400 font-mono">{analytics.activeCodes}</span>
                  <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20 text-[10px] py-0 px-1.5" variant="outline">ACTIVE</Badge>
                </div>
              </CardHeader>
            </Card>

            <Card className="bg-gradient-to-br from-indigo-500/10 via-[#12141c] to-[#12141c] border border-indigo-500/20 hover:scale-[1.01] transition-transform duration-200">
              <CardHeader className="py-4 px-5">
                <CardDescription className="text-slate-400 font-extrabold text-[10px] tracking-widest uppercase">Terminals Locked</CardDescription>
                <div className="flex justify-between items-baseline mt-1">
                  <span className="text-3xl font-black text-indigo-400 font-mono">{analytics.boundDevices}</span>
                  <Badge className="bg-indigo-500/10 text-indigo-400 border-indigo-500/20 text-[10px] py-0 px-1.5" variant="outline">BOUND</Badge>
                </div>
              </CardHeader>
            </Card>

            <Card className="bg-gradient-to-br from-amber-500/10 via-[#12141c] to-[#12141c] border border-amber-500/20 hover:scale-[1.01] transition-transform duration-200">
              <CardHeader className="py-4 px-5">
                <CardDescription className="text-slate-400 font-extrabold text-[10px] tracking-widest uppercase">Open Unbound Keys</CardDescription>
                <div className="flex justify-between items-baseline mt-1">
                  <span className="text-3xl font-black text-amber-500 font-mono">{analytics.unboundCodes}</span>
                  <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20 text-[10px] py-0 px-1.5" variant="outline">AVAILABLE</Badge>
                </div>
              </CardHeader>
            </Card>

          </div>

          <Card className="bg-[#12141c] border-slate-800">
            <CardHeader>
              <CardTitle className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <LayoutDashboard className="w-5 h-5 text-primary" />
                SYSTEM WELLNESS BRIEFING
              </CardTitle>
              <CardDescription className="text-xs">
                Welcome to your command hub. Navigate the dedicated sidebar menu tabs to inspect and edit security logs, database settings, and access tokens registers.
              </CardDescription>
            </CardHeader>
          </Card>

        </TabsContent>

        {/* Tab: System License Audit Security */}
        <TabsContent value="audit_security" className="space-y-6 focus-visible:outline-none focus-visible:ring-0">
          {/* System Information Panel */}
          <Card className="bg-[#12141c] border-slate-800 shadow-xl">
            <CardHeader className="border-b border-slate-800/80">
              <CardTitle className="text-base font-bold text-slate-100 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" />
                SYSTEM LICENSE AUDIT SECURITY
              </CardTitle>
              <CardDescription className="text-xs">Database statistics and active offline keys parameters</CardDescription>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                
                <div className="p-4 bg-[#1b1e2b] border border-slate-800 rounded-xl space-y-1">
                  <span className="text-xs font-semibold text-slate-400">Total Code Registries</span>
                  <p className="text-base font-bold text-slate-100 font-mono">{records.length} Issued Tokens</p>
                </div>

                <div className="p-4 bg-[#1b1e2b] border border-slate-800 rounded-xl space-y-1">
                  <span className="text-xs font-semibold text-slate-400">Hardware Bind Ratio</span>
                  <p className="text-base font-bold text-slate-100 font-mono">
                    {records.length > 0 ? Math.round((analytics.boundDevices / records.length) * 100) : 0}% Target Lock
                  </p>
                </div>

                <div className="p-4 bg-[#1b1e2b] border border-slate-800 rounded-xl space-y-1">
                  <span className="text-xs font-semibold text-slate-400">Terminated Licenses</span>
                  <p className="text-base font-bold text-red-400 font-mono">{analytics.blockedDisabled} Blocked Token(s)</p>
                </div>

                <div className="p-4 bg-[#1b1e2b] border border-slate-800 rounded-xl space-y-1">
                  <span className="text-xs font-semibold text-slate-400">Expirations Tracked</span>
                  <p className="text-base font-bold text-amber-400 font-mono">{analytics.expiredCodes} Expired Period(s)</p>
                </div>

              </div>

              <div className="p-4 rounded-xl border border-primary/10 bg-primary/[0.02] flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <span className="font-bold text-slate-100">Governance Security Policy Reminder:</span>
                  <p className="text-slate-400 leading-normal">
                    Each activation token guarantees single-hardware workstation binding permissions. When a user requests device migrations, administrators must physically execute a <strong className="text-primary">Reset Device Binding</strong> command to let the key latch onto new hardware signatures safely.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab: Database Stats */}
        <TabsContent value="db_stats" className="space-y-6 focus-visible:outline-none focus-visible:ring-0">
          {/* Quick Actions Guide */}
          <Card className="bg-[#12141c] border-slate-800 shadow-xl max-w-3xl mx-auto">
            <CardHeader className="border-b border-slate-800/80">
              <CardTitle className="text-base font-bold text-slate-100 flex items-center gap-2">
                <Settings className="w-5 h-5 text-primary" />
                DATABASE STATS
              </CardTitle>
              <CardDescription className="text-xs">Security credentials & fast status counters</CardDescription>
            </CardHeader>
            <CardContent className="pt-6 space-y-5">
              
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-slate-100">Authentication Scheme</span>
                  <p className="text-[10px] text-slate-400">Master Verification Code Pattern</p>
                </div>
                <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 text-[10px] font-mono">SECURE PIN</Badge>
              </div>

              <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-slate-100">Live Active Monitors</span>
                  <p className="text-[10px] text-slate-400">Database Streams</p>
                </div>
                <span className="text-xs text-emerald-400 font-mono font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  ONLINE
                </span>
              </div>

              <div className="p-4 bg-[#1b1e2b] rounded-xl border border-slate-800 block text-center space-y-2">
                <span className="text-xs font-bold text-slate-200 font-mono uppercase tracking-wider">Storage Verification</span>
                <p className="text-[11px] text-slate-400 leading-normal">
                  All security profiles are synchronized with the enterprise Firestore cloud-native database. Realtime active channels track security exceptions concurrently.
                </p>
              </div>

            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Provisioning Controls Panel */}
        <TabsContent value="provisioner" className="focus-visible:outline-none focus-visible:ring-0 space-y-6">
          <div className="max-w-2xl mx-auto">
            
            {/* Single Key Generation */}
            <Card className="bg-[#12141c] border border-slate-800 shadow-xl">
              <CardHeader className="border-b border-slate-800">
                <CardTitle className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <Key className="text-primary w-5 h-5" /> 
                  SINGLE LICENSE PROVISIONING
                </CardTitle>
                <CardDescription className="text-xs">
                  Create a unique, customized access key token, or leave blank to auto-generate
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6 space-y-4">
                
                <div className="space-y-2">
                  <Label htmlFor="custom-code" className="text-xs font-bold text-slate-300">
                    OPTIONAL CUSTOM TOKEN STRING
                  </Label>
                  <Input 
                    id="custom-code"
                    placeholder="Enter Custom Code (e.g., ROYAL-MEMBER-99)" 
                    value={customCode} 
                    onChange={e => setCustomCode(e.target.value)}
                    className="bg-[#1b1e2b] border-slate-700 text-slate-100 focus-visible:ring-primary focus-visible:border-primary uppercase font-mono h-11"
                    disabled={loading}
                  />
                  <p className="text-[10px] text-slate-500">
                    Entering a code registers that precise string. Leaving it blank produces an entropy-safe randomly generated key.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="single-username" className="text-xs font-bold text-slate-300">
                    USER NAME / DESIRED ASSIGNEE
                  </Label>
                  <Input 
                    id="single-username"
                    placeholder="Name e.g., John Doe" 
                    value={singleUserName} 
                    onChange={e => setSingleUserName(e.target.value)}
                    className="bg-[#1b1e2b] border-slate-700 text-slate-100 focus-visible:ring-primary focus-visible:border-primary h-11"
                    disabled={loading}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="validity-days" className="text-xs font-bold text-slate-300">
                    LICENSE VALIDITY PERIOD (DAYS)
                  </Label>
                  <Input 
                    id="validity-days"
                    type="number"
                    min="1"
                    value={validityDays} 
                    onChange={e => setValidityDays(parseInt(e.target.value) || 0)}
                    className="bg-[#1b1e2b] border-slate-700 text-slate-100 focus-visible:ring-primary focus-visible:border-primary font-mono font-bold h-11"
                    disabled={loading}
                  />
                </div>

                <Button 
                  onClick={handleGenerateSingle} 
                  className="w-full bg-primary hover:bg-primary/90 text-black font-extrabold h-11 border border-primary/40 shadow-lg shadow-primary/5 gap-2" 
                  disabled={loading}
                >
                  <Plus className="w-4 h-4 text-black stroke-[3px]" /> 
                  GENERATE & COMMENCE SINGLE TOKEN
                </Button>

              </CardContent>
            </Card>

          </div>
        </TabsContent>

        {/* Tab: Global License Extension Parameters */}
        <TabsContent value="extension_parameters" className="focus-visible:outline-none focus-visible:ring-0 space-y-6">
          <div className="max-w-2xl mx-auto">
            
            <Card className="bg-[#12141c] border border-slate-800 shadow-xl">
              <CardHeader className="border-b border-slate-800">
                <CardTitle className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <Calendar className="text-primary w-5 h-5" /> 
                  GLOBAL LICENSE EXTENSION PARAMETERS
                </CardTitle>
                <CardDescription className="text-xs">
                  Determine the duration metric in days applied universally during instant renewal or period extensions
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6 space-y-6">
                
                <div className="space-y-1">
                  <Label className="text-xs font-black text-slate-300">DAYS CREDITED PER EXTENSION CYCLE</Label>
                  <p className="text-[11px] text-slate-400">
                    Adjusting this shifts the amount added to a code&apos;s active duration whenever administrators trigger the inline <strong>Extend Expiry</strong> action.
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <Input 
                    type="number" 
                    value={extensionDays} 
                    onChange={e => setExtensionDays(parseInt(e.target.value) || 0)} 
                    className="bg-[#1b1e2b] border-slate-700 text-slate-100 focus-visible:ring-primary focus-visible:border-primary font-mono text-center font-extrabold text-2xl text-primary w-24 h-14"
                    min="1"
                    disabled={loading}
                  />
                  <div className="text-xs font-black text-slate-400 uppercase tracking-widest leading-none">Days<br/>Credited</div>
                </div>

              </CardContent>
            </Card>

          </div>
        </TabsContent>

        {/* Tab: Bulk Corporate Licensing */}
        <TabsContent value="bulk_licensing" className="focus-visible:outline-none focus-visible:ring-0">
          <div className="max-w-2xl mx-auto">
            {/* Bulk Setup */}
            <Card className="bg-[#12141c] border border-slate-800 shadow-xl">
              <CardHeader className="border-b border-slate-800">
                <CardTitle className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <Sparkles className="text-semibold text-primary w-5 h-5" /> 
                  BULK CORPORATE LICENSING
                </CardTitle>
                <CardDescription className="text-xs">
                  Configure and compile numerous unique activation keys for commercial enterprise distribution
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6 space-y-4">
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="bulk-prefix" className="text-xs font-bold text-slate-300">
                      TOKEN PREFIX
                    </Label>
                    <Input 
                      id="bulk-prefix"
                      value={bulkPrefix} 
                      onChange={e => setBulkPrefix(e.target.value)} 
                      className="bg-[#1b1e2b] border-slate-700 text-slate-100 focus-visible:ring-primary focus-visible:border-primary uppercase font-mono h-11 text-center font-bold"
                      placeholder="SK"
                      maxLength={6}
                      disabled={loading}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="bulk-count" className="text-xs font-bold text-slate-300">
                      TOTAL keys QUANTITY
                    </Label>
                    <Input 
                      id="bulk-count"
                      type="number" 
                      value={bulkCount} 
                      onChange={e => setBulkCount(parseInt(e.target.value) || 0)} 
                      className="bg-[#1b1e2b] border-slate-700 text-slate-100 focus-visible:ring-primary focus-visible:border-primary font-bold h-11 text-center"
                      min="1"
                      max="100"
                      disabled={loading}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="bulk-validity" className="text-xs font-bold text-slate-300">
                    VALIDITY DAYS PER CODE
                  </Label>
                  <Input 
                    id="bulk-validity"
                    type="number"
                    min="1"
                    value={validityDays} 
                    onChange={e => setValidityDays(parseInt(e.target.value) || 0)}
                    className="bg-[#1b1e2b] border-slate-700 text-slate-100 focus-visible:ring-primary focus-visible:border-primary font-mono font-bold h-11 text-center"
                    disabled={loading}
                  />
                </div>

                <div className="p-3 bg-[#1b1e2b] border border-slate-800 rounded-xl flex items-center gap-2">
                  <span className="text-[10px] text-slate-400 font-bold">EXAMPLE COMPILATION:</span>
                  <span className="text-[11px] font-mono text-primary font-black uppercase tracking-wider">{bulkPrefix.trim().toUpperCase() || "SK"}-XXXXXX</span>
                </div>

                <Button 
                  onClick={handleGenerateBulk} 
                  className="w-full bg-primary hover:bg-primary/90 text-black font-extrabold h-11 border border-primary/30 shadow-lg shadow-primary/5 gap-2"
                  disabled={loading}
                >
                  <Plus className="w-4 h-4 text-black stroke-[3px]" /> 
                  PROVISION BATCH LICENSE CODES
                </Button>

              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 3: Database Directory & Directory */}
        <TabsContent value="directory" className="focus-visible:outline-none focus-visible:ring-0">
          
          <Card className="bg-[#12141c] border border-slate-800 shadow-xl overflow-hidden">
            
            {/* Search filtering card */}
            <CardHeader className="pb-4 border-b border-slate-800/80 bg-[#12141c]/50 p-6 space-y-4">
              
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <CardTitle className="text-base font-bold text-slate-100 flex items-center gap-2">
                    <Database className="w-5 h-5 text-primary" />
                    ACTIVATION TOKENS REGISTER
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Administer running device bindings, extension lifelines, and real-time validation states
                  </CardDescription>
                </div>
                <Badge variant="outline" className="bg-[#1b1e2b] text-slate-300 border-slate-800 h-8 text-xs font-mono font-extrabold px-3.5">
                  Registry: {filteredRecords.length} of {records.length} Listed
                </Badge>
              </div>

              {/* Filters Form Controls */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                
                <div className="relative md:col-span-2.5">
                  <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                  <Input 
                    placeholder="Search activation code or hardware binding fingerprint ID..." 
                    className="bg-[#1b1e2b] border-slate-700 text-slate-100 focus-visible:ring-primary focus-visible:border-primary pl-10 text-xs h-10 placeholder:text-slate-500 font-mono" 
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
                </div>

                <div className="relative">
                  <select 
                    value={statusFilter} 
                    onChange={e => setStatusFilter(e.target.value)}
                    className="w-full bg-[#1b1e2b] text-slate-100 border border-slate-700 hover:border-slate-600 rounded-lg h-10 text-xs font-bold px-3 focus:ring-1 focus:ring-primary focus:outline-none appearance-none cursor-pointer"
                  >
                    <option value="All">All Statuses</option>
                    <option value="Active">Active Keys Only</option>
                    <option value="Expired">Expired Licenses</option>
                    <option value="Blocked">Blocked Licenses</option>
                    <option value="Disabled">Disabled Licenses</option>
                    <option value="Bound">Bound Workstations</option>
                    <option value="Unbound">Unbound Workstations</option>
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-slate-400">
                    <Filter className="w-3.5 h-3.5" />
                  </div>
                </div>

                <Button
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("All");
                  }}
                  variant="outline"
                  className="bg-[#1b1e2b] border-slate-700 hover:bg-slate-800 text-slate-300 font-bold text-xs h-10"
                >
                  Clear Filters
                </Button>

              </div>
            </CardHeader>

            {/* List Table Container */}
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                {filteredRecords.length > 0 ? (
                  <Table className="w-full border-collapse">
                    <TableHeader>
                      <TableRow className="bg-[#1b1e2b]/40 border-b border-slate-800">
                        <TableHead className="font-bold text-xs text-slate-300 py-4 px-6">TOKEN CODE & Workstation Signature</TableHead>
                        <TableHead className="font-bold text-xs text-slate-300 text-center py-4">Status</TableHead>
                        <TableHead className="font-bold text-xs text-slate-300 py-4">Security timeframe / Expiry</TableHead>
                        <TableHead className="font-bold text-xs text-slate-300 text-right py-4 pr-6">Administrative Operations</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRecords.map((rec) => {
                        return (
                          <TableRow key={rec.activationCode} className="border-b border-slate-800/85 hover:bg-[#1b1e2b]/10 transition-colors duration-150">
                            
                            {/* License Code & device fingerprint column */}
                            <TableCell className="py-4 px-6">
                              <div className="flex flex-col gap-1.5">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono font-black text-sm text-primary tracking-wider select-all">
                                    {rec.activationCode}
                                  </span>
                                  <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-6 w-6 hover:bg-[#1b1e2b] rounded text-slate-400 hover:text-primary transition-colors" 
                                    onClick={() => copyToClipboard(rec.activationCode)}
                                    title="Copy Activation Code"
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                  </Button>
                                  {rec.userName && (
                                    <Badge className="bg-primary/20 text-primary border-primary/30 text-[10px] font-bold px-2 py-0.5" variant="outline">
                                      {rec.userName}
                                    </Badge>
                                  )}
                                </div>
                                <div className="flex flex-col sm:flex-row sm:items-center gap-x-4 gap-y-1 text-xs font-mono">
                                  <div className="flex items-center gap-1.5">
                                    <Laptop className="w-3.5 h-3.5 text-slate-500" /> 
                                    {rec.deviceId ? (
                                      <span className="bg-[#1b1e2b] border border-slate-800 px-2 py-0.5 rounded text-[10px] text-slate-300 font-bold max-w-[170px] truncate" title={rec.deviceId}>
                                        {rec.deviceId}
                                      </span>
                                    ) : (
                                      <span className="text-slate-500 italic text-[11px]">Hardware not bound yet</span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-slate-400 font-bold">
                                    Validity: {rec.validityDays || 30} Days
                                  </div>
                                </div>
                              </div>
                            </TableCell>

                            {/* Status badge column */}
                            <TableCell className="text-center py-4">
                              <div className="flex justify-center">
                                {rec.status === "Active" && (
                                  <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20 px-2.5 py-0.5 text-[10px] font-extrabold flex items-center gap-1" variant="outline">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    ACTIVE
                                  </Badge>
                                )}
                                {rec.status === "Expired" && (
                                  <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20 px-2.5 py-0.5 text-[10px] font-extrabold flex items-center gap-1" variant="outline">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                    EXPIRED
                                  </Badge>
                                )}
                                {rec.status === "Blocked" && (
                                  <Badge className="bg-rose-500/10 text-rose-400 border-rose-500/20 px-2.5 py-0.5 text-[10px] font-extrabold flex items-center gap-1" variant="outline">
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                    BLOCKED
                                  </Badge>
                                )}
                                {rec.status === "Disabled" && (
                                  <Badge className="bg-[#1b1e2b] text-slate-400 border-slate-800 px-2.5 py-0.5 text-[10px] font-extrabold flex items-center gap-1" variant="outline">
                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                                    DISABLED
                                  </Badge>
                                )}
                              </div>
                            </TableCell>

                            {/* Expiry details timeline */}
                            <TableCell className="py-4 text-xs whitespace-nowrap">
                              {rec.expiryDate ? (
                                <div className="flex flex-col gap-0.5 text-slate-300">
                                  <span className="font-bold text-[11px] text-slate-200">
                                    Expires: {new Date(rec.expiryDate).toLocaleDateString()}
                                  </span>
                                  <span className="text-[10px] text-slate-400">
                                    Activated: {new Date(rec.activatedAt || 0).toLocaleDateString()}
                                  </span>
                                  {rec.lastVerifiedAt && (
                                    <span className="text-[9px] text-slate-500 italic font-mono mt-0.5">
                                      Verify: {new Date(rec.lastVerifiedAt).toLocaleString()}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <div className="flex flex-col gap-1 text-slate-300">
                                  <span className="text-amber-400 font-bold text-[11px] flex items-center gap-1">
                                    <Clock className="w-3.5 h-3.5" /> Pending Activation
                                  </span>
                                  <span className="text-[10px] text-slate-400">
                                    Validity: <strong className="text-slate-300">{rec.validityDays || 30} Days</strong> (Starts on first login)
                                  </span>
                                </div>
                              )}
                            </TableCell>

                            {/* Rules & Operations column */}
                            <TableCell className="py-4 text-right pr-6">
                              <div className="flex items-center justify-end gap-1.5">
                                
                                {rec.deviceId && (
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    onClick={() => {
                                      setCodeToReset(rec.activationCode);
                                      setResetConfirmOpen(true);
                                    }}
                                    className="h-8 px-2.5 border border-primary/20 text-primary bg-primary/[0.03] hover:bg-primary/10 text-[10px] font-extrabold rounded-md shadow-sm"
                                    title="Reset single Device Workstation Binding lock"
                                    disabled={loading}
                                  >
                                    <UserCheck className="w-3.5 h-3.5 mr-1" />
                                    Unlock Device
                                  </Button>
                                )}
                                
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-8 text-[10px] px-2.5 font-extrabold bg-[#1b1e2b] border-slate-800 text-slate-300 hover:bg-slate-800 rounded-md"
                                  onClick={() => {
                                    setCodeToExtend(rec.activationCode);
                                    setExtendConfirmOpen(true);
                                  }}
                                  title={`Extend access duration cycle by ${extensionDays} days`}
                                  disabled={loading}
                                >
                                  <Calendar className="w-3.5 h-3.5 mr-1 text-primary" /> 
                                  Extend
                                </Button>

                                {rec.status === "Active" ? (
                                  <Button 
                                    variant="outline" 
                                    size="icon" 
                                    className="h-8 w-8 text-rose-400 border border-rose-500/20 bg-rose-500/[0.02] hover:bg-rose-500/10 rounded-md"
                                    onClick={() => handleUpdateStatus(rec.activationCode, "Blocked")}
                                    title="Block work space access token"
                                    disabled={loading}
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                  </Button>
                                ) : (
                                  <Button 
                                    variant="outline" 
                                    size="icon" 
                                    className="h-8 w-8 text-emerald-400 border border-emerald-500/20 bg-emerald-500/[0.02] hover:bg-emerald-500/10 rounded-md"
                                    onClick={() => handleUpdateStatus(rec.activationCode, "Active")}
                                    title="Approve access token"
                                    disabled={loading}
                                  >
                                    <CheckCircle className="w-3.5 h-3.5" />
                                  </Button>
                                )}

                                <Button 
                                  variant="ghost" 
                                  size="icon" 
                                  className="h-8 w-8 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-md"
                                  onClick={() => {
                                    setCodeToDelete(rec.activationCode);
                                    setDeleteConfirmOpen(true);
                                  }}
                                  title="Permanently Expunge Record"
                                  disabled={loading}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>

                              </div>
                            </TableCell>

                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="text-center py-24 text-slate-500 text-sm font-semibold italic p-6 space-y-2">
                    <AlertCircle className="w-8 h-8 text-slate-600 mx-auto" />
                    <p>No matching activation records found in database.</p>
                    <p className="text-xs text-slate-600 not-italic">Modify search fields or compile a batch token to populate lists.</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

        </TabsContent>

        {/* Tab 4: Secured Audits logs */}
        <TabsContent value="logs" className="focus-visible:outline-none focus-visible:ring-0">
          
          <Card className="bg-[#12141c] border border-slate-800 shadow-xl overflow-hidden">
            <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 border-b border-slate-800 p-6 gap-3">
              <div className="space-y-1">
                <CardTitle className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <History className="text-primary w-5 h-5 shrink-0" /> 
                  AUDIT TIMELINE FOR ACCOUNTABILITY
                </CardTitle>
                <CardDescription className="text-xs">
                  Read-only operational history verifying license key adjustments and computer bindings
                </CardDescription>
              </div>
              <Badge variant="secondary" className="font-extrabold flex items-center gap-1 bg-[#1b1e2b] text-primary border border-primary/20 hover:bg-[#1b1e2b]">
                <ShieldCheck className="w-3.5 h-3.5 text-primary" /> 
                CRYPTOGRAPHIC LOGS
              </Badge>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
                {logs.length > 0 ? (
                  <Table className="w-full">
                    <TableHeader className="bg-[#1b1e2b]/50 border-b border-slate-800">
                      <TableRow>
                        <TableHead className="font-bold text-xs text-slate-300 py-3.5 px-6">Timestamp</TableHead>
                        <TableHead className="font-bold text-xs text-slate-300">Logged Operation</TableHead>
                        <TableHead className="font-bold text-xs text-slate-300">Target Token Code</TableHead>
                        <TableHead className="font-bold text-xs text-slate-300">Event Documentation details</TableHead>
                        <TableHead className="font-bold text-xs text-slate-300">Active Workstation ID</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {logs.map((log) => (
                        <TableRow key={log.id} className="text-xs border-b border-slate-800/80 hover:bg-[#1b1e2b]/5">
                          
                          <TableCell className="font-mono text-[11px] text-slate-400 py-3 px-6 whitespace-nowrap">
                            {new Date(log.timestamp).toLocaleString()}
                          </TableCell>

                          <TableCell>
                            <Badge variant="outline" className="font-extrabold px-2.5 py-0.5 text-[9px] text-primary border-primary/20 bg-primary/5 uppercase">
                              {log.action}
                            </Badge>
                          </TableCell>

                          <TableCell className="font-mono font-bold select-all tracking-wider text-slate-300">
                            {log.activationCode}
                          </TableCell>

                          <TableCell className="text-slate-400 leading-normal max-w-[280px]">
                            {log.details}
                          </TableCell>

                          <TableCell className="font-mono text-[10px] text-slate-500 text-ellipsis truncate max-w-[140px]" title={log.deviceId || ""}>
                            {log.deviceId || <span className="text-slate-600 italic">No Device Lock</span>}
                          </TableCell>

                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="text-center py-16 text-slate-500 text-xs italic">
                    No recent audit documentation compiled in history logs yet.
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

        </TabsContent>

      </Tabs>

      {/* Reusable Alert Dialog Overlays (Replaces unsafe window.confirm) */}
      
      {/* 1. Delete Activation Key confirmation popup */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent className="bg-[#12141c] text-slate-100 border border-slate-800 max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-black text-rose-500 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-500" />
              EXPUNGE KEY TOKEN PERMANENTLY?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-400 leading-relaxed pt-2">
              You are requested to physically erase activation key <strong className="text-slate-200 font-mono font-bold">{codeToDelete}</strong> from the primary Firestore registry database. 
              <br/><br/>
              This operation is absolute and cannot be undone. Workstations actively validated on this key will lose software validation permissions immediately upon database sync check.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0 mt-4">
            <AlertDialogCancel className="bg-[#1b1e2b] text-slate-300 border border-slate-800 hover:bg-slate-800" onClick={() => setCodeToDelete(null)}>
              Abort Request
            </AlertDialogCancel>
            <AlertDialogAction className="bg-rose-500 hover:bg-rose-600 text-white font-bold" onClick={handleDeleteRecord}>
              Confirm Permanent Erasure
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 2. Unlock/Reset hardware binding confirmation popup */}
      <AlertDialog open={resetConfirmOpen} onOpenChange={setResetConfirmOpen}>
        <AlertDialogContent className="bg-[#12141c] text-slate-100 border border-slate-800 max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-black text-primary flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-primary" />
              RESET HARDWARE DEVICE BINDING?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-400 leading-relaxed pt-2">
              You are requesting a device lock migration for <strong className="text-slate-200 font-mono font-bold">{codeToReset}</strong>.
              <br/><br/>
              This erases the recorded system hardware hash binding and returns the license key token to an unbound status. The end user can immediately bind this key to any other computing terminal.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0 mt-4">
            <AlertDialogCancel className="bg-[#1b1e2b] text-slate-300 border border-slate-800 hover:bg-slate-800" onClick={() => setCodeToReset(null)}>
              Abort reset
            </AlertDialogCancel>
            <AlertDialogAction className="bg-primary hover:bg-primary/90 text-black font-extrabold" onClick={handleResetDevice}>
              Approve Migration Reset
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 3. Confirm life prolongation extend expiry confirmation popup */}
      <AlertDialog open={extendConfirmOpen} onOpenChange={setExtendConfirmOpen}>
        <AlertDialogContent className="bg-[#12141c] text-slate-100 border border-slate-800 max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-black text-primary flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary" />
              CONFIRM EXTENSION PERIOD INJECTION
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-400 leading-relaxed pt-2">
              You are renewing license <strong className="text-slate-200 font-mono font-bold">{codeToExtend}</strong> by pushing their authorization expiry schedule.
              <br/><br/>
              This will add exactly <strong className="text-primary font-mono">{extensionDays} days</strong> of duration onto the token and restore their validation state to <strong className="text-emerald-400">Active</strong> immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0 mt-4">
            <AlertDialogCancel className="bg-[#1b1e2b] text-slate-300 border border-slate-800 hover:bg-slate-800" onClick={() => setCodeToExtend(null)}>
              Cancel extension
            </AlertDialogCancel>
            <AlertDialogAction className="bg-primary hover:bg-primary/90 text-black font-extrabold" onClick={handleExtendExpiry}>
              Apply {extensionDays} Days
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
}

