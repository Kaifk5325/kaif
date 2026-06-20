
"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { spDataStore, dptDataStore, digitPrefixes, allSpPanas, allDptPanas } from "@/lib/data";
import { InteractiveTable } from "./InteractiveTable";
import { EntryForm, type ProcessedEntry } from "./EntryForm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { 
  Trash2, 
  ClipboardCopy, 
  Save, 
  Upload, 
  Calculator, 
  History, 
  PlusCircle, 
  List, 
  Users, 
  Hash, 
  BarChart3,
  LayoutDashboard,
  ReceiptText,
  Undo2,
  Zap,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  Lock,
  Copy,
  Clock,
  MinusCircle,
  ShieldCheck,
  KeyRound,
  Database,
  Activity,
  LogOut,
  Sparkles,
  Calendar
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useActivation } from "./ActivationSystem";
import AdminDashboard from "./AdminDashboard";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { CustomReportDialog } from "./CustomReportDialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarInset,
  SidebarTrigger,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

const LOCAL_STORAGE_KEY_RECORDS = 'skOnlineSavedRecords_v9';
const LOCAL_STORAGE_KEY_SESSION = 'skOnlineCurrentSession_v9';

type TransactionStatus = 'Active' | 'Undone' | 'Locked';

interface Transaction {
  id: string;
  timestamp: number;
  mode: string;
  category?: string;
  entries: ProcessedEntry[];
  summary?: string;
  isReport?: boolean;
  status: TransactionStatus;
  cutoffAmount?: number;
  spCutoffAmount?: number;
  dptCutoffAmount?: number;
  cutoffTarget?: string;
  affectedCount?: number;
  reportText?: string;
  snapshotBefore?: {
    sp: [string, number][];
    dpt: [string, number][];
  };
}

interface SavedRecord {
  id: string;
  name: string;
  timestamp: number;
  spEntries: [string, number][];
  dptEntries: [string, number][];
  transactions: Transaction[];
  totalAmount: number;
}

function FooterCopyright() {
  const [year, setYear] = useState<number | null>(null);
  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);
  return (
    <span>&copy; {year ?? ""} SK Online</span>
  );
}

export default function RoyalCalcApp() {
  const { toast } = useToast();
  const { setOpenMobile } = useSidebar();
  const { isAdmin, logoutAdmin, loginAdmin } = useActivation();
  const [spEntries, setSpEntries] = useState<Map<string, number>>(new Map());
  const [dptEntries, setDptEntries] = useState<Map<string, number>>(new Map());
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [savedRecords, setSavedRecords] = useState<SavedRecord[]>([]);
  
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState<boolean>(false);
  const [activeView, setActiveView] = useState<string>("dashboard");
  const [adminActiveTab, setAdminActiveTab] = useState<string>("overview");
  const [isAdminPromptOpen, setIsAdminPromptOpen] = useState(false);
  const [adminPromptPin, setAdminPromptPin] = useState("");
  const [adminPromptError, setAdminPromptError] = useState("");
  const [activeEntryMode, setActiveEntryMode] = useState<string>("multi-pana");

  const [spCutoff, setSpCutoff] = useState<string>("");
  const [dptCutoff, setDptCutoff] = useState<string>("");
  const [generatedReport, setGeneratedReport] = useState<string>("");
  const [isReportDialogOpen, setIsReportDialogOpen] = useState<boolean>(false);

  const [isInitialized, setIsInitialized] = useState(false);

  // Auto-redirect when admin mode is activated/deactivated
  useEffect(() => {
    if (isAdmin) {
      if (activeView !== "admin_dashboard") {
        setActiveView("admin_dashboard");
      }
    } else {
      if (activeView === "admin_dashboard") {
        setActiveView("dashboard");
      }
    }
  }, [isAdmin, activeView]);

  // Initial data load
  useEffect(() => {
    const storedRecords = localStorage.getItem(LOCAL_STORAGE_KEY_RECORDS);
    if (storedRecords) {
      try {
        const parsed = JSON.parse(storedRecords);
        if (Array.isArray(parsed)) setSavedRecords(parsed);
      } catch (e) {
        console.error("Failed to load saved records", e);
      }
    }

    const storedSession = localStorage.getItem(LOCAL_STORAGE_KEY_SESSION);
    if (storedSession) {
      try {
        const session = JSON.parse(storedSession);
        if (session.spEntries) setSpEntries(new Map(session.spEntries));
        if (session.dptEntries) setDptEntries(new Map(session.dptEntries));
        if (session.transactions) setTransactions(session.transactions);
        if (session.spCutoff) setSpCutoff(session.spCutoff || "");
        if (session.dptCutoff) setDptCutoff(session.dptCutoff || "");
        if (session.activeView) setActiveView(session.activeView || "dashboard");
        if (session.activeEntryMode) setActiveEntryMode(session.activeEntryMode || "multi-pana");
      } catch (e) {
        console.error("Failed to load session", e);
      }
    }
    setIsInitialized(true);
  }, []);

  // Sync session to localStorage
  useEffect(() => {
    if (!isInitialized) return;
    const session = {
      spEntries: Array.from(spEntries.entries()),
      dptEntries: Array.from(dptEntries.entries()),
      transactions,
      spCutoff,
      dptCutoff,
      activeView,
      activeEntryMode
    };
    localStorage.setItem(LOCAL_STORAGE_KEY_SESSION, JSON.stringify(session));
  }, [spEntries, dptEntries, transactions, spCutoff, dptCutoff, activeView, activeEntryMode, isInitialized]);

  // Sync saved records to localStorage
  useEffect(() => {
    if (!isInitialized) return;
    localStorage.setItem(LOCAL_STORAGE_KEY_RECORDS, JSON.stringify(savedRecords));
  }, [savedRecords, isInitialized]);

  const totalAmount = useMemo(() => {
    let currentTotal = 0;
    spEntries.forEach(amount => (currentTotal += amount));
    dptEntries.forEach(amount => (currentTotal += amount));
    return currentTotal;
  }, [spEntries, dptEntries]);

  const handleEntriesUpdate = useCallback((newEntries: ProcessedEntry[], mode: string, summary?: string, category?: string) => {
    const isSubtraction = activeView === "subtraction";

    if (isSubtraction) {
      const tempSp = new Map(spEntries);
      const tempDpt = new Map(dptEntries);

      for (const entry of newEntries) {
        if (entry.tableType === "SP" || !entry.tableType) {
          if (allSpPanas.has(entry.pana)) {
            const current = tempSp.get(entry.pana) || 0;
            if (entry.amount > current) {
              toast({
                variant: "destructive",
                title: "Insufficient Balance",
                description: `Pana ${entry.pana} (SP) has only ${current}. Cannot subtract ${entry.amount}.`,
              });
              return;
            }
            tempSp.set(entry.pana, current - entry.amount);
          }
        }
        if (entry.tableType === "DPT" || !entry.tableType) {
          if (allDptPanas.has(entry.pana)) {
            const current = tempDpt.get(entry.pana) || 0;
            if (entry.amount > current) {
              toast({
                variant: "destructive",
                title: "Insufficient Balance",
                description: `Pana ${entry.pana} (DPT) has only ${current}. Cannot subtract ${entry.amount}.`,
              });
              return;
            }
            tempDpt.set(entry.pana, current - entry.amount);
          }
        }
      }
    }

    setSpEntries(prevSp => {
      const nextSp = new Map(prevSp);
      newEntries.forEach(({ pana, amount, tableType }) => {
        if (tableType === "SP" || !tableType) {
          if (allSpPanas.has(pana)) {
            const current = nextSp.get(pana) || 0;
            if (isSubtraction) {
              nextSp.set(pana, Math.max(0, current - amount));
            } else {
              nextSp.set(pana, current + amount);
            }
          }
        }
      });
      return nextSp;
    });

    setDptEntries(prevDpt => {
      const nextDpt = new Map(prevDpt);
      newEntries.forEach(({ pana, amount, tableType }) => {
        if (tableType === "DPT" || !tableType) {
          if (allDptPanas.has(pana)) {
            const current = nextDpt.get(pana) || 0;
            if (isSubtraction) {
              nextDpt.set(pana, Math.max(0, current - amount));
            } else {
              nextDpt.set(pana, current + amount);
            }
          }
        }
      });
      return nextDpt;
    });

    setTransactions(prev => {
      const updatedPrev = prev.map(t => {
        if (t.isReport && t.status === 'Active') {
          return { ...t, status: 'Locked' as const };
        }
        return t;
      });

      let finalCategory = category;
      if (!finalCategory && newEntries.length > 0) {
        const hasSp = newEntries.some(e => allSpPanas.has(e.pana));
        const hasDpt = newEntries.some(e => allDptPanas.has(e.pana));
        if (hasSp && hasDpt) finalCategory = "Both";
        else if (hasSp) finalCategory = "SP";
        else if (hasDpt) finalCategory = "DPT";
      }

      const newTransaction: Transaction = {
        id: `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: Date.now(),
        mode: isSubtraction ? `Subtraction (${mode})` : mode,
        category: finalCategory,
        entries: newEntries,
        summary,
        status: 'Active'
      };
      return [newTransaction, ...updatedPrev];
    });
    
    toast({
      title: isSubtraction ? "Entries Subtracted" : "Entries Added",
      description: `Successfully processed ${newEntries.length} entries using ${mode}.`,
    });
  }, [toast, allSpPanas, allDptPanas, activeView, spEntries, dptEntries]);

  const handleDeleteTransaction = useCallback((id: string) => {
    const txIndex = transactions.findIndex(t => t.id === id);
    if (txIndex === -1) return;
    const transaction = transactions[txIndex];
    if (transaction.status !== 'Active') return;

    let spRestoration: [string, number][] | null = null;
    let dptRestoration: [string, number][] | null = null;

    if (transaction.isReport && transaction.snapshotBefore) {
      spRestoration = transaction.snapshotBefore.sp;
      dptRestoration = transaction.snapshotBefore.dpt;
    } else {
      const isSubtraction = transaction.mode.startsWith("Subtraction");
      
      const nextSp = new Map(spEntries);
      transaction.entries.forEach(({ pana, amount, tableType }) => {
        if (tableType === "SP" || !tableType) {
          if (allSpPanas.has(pana)) {
            const current = nextSp.get(pana) || 0;
            if (isSubtraction) {
              nextSp.set(pana, current + amount);
            } else {
              nextSp.set(pana, Math.max(0, current - amount));
            }
          }
        }
      });
      spRestoration = Array.from(nextSp.entries());

      const nextDpt = new Map(dptEntries);
      transaction.entries.forEach(({ pana, amount, tableType }) => {
        if (tableType === "DPT" || !tableType) {
          if (allDptPanas.has(pana)) {
            const current = nextDpt.get(pana) || 0;
            if (isSubtraction) {
              nextDpt.set(pana, current + amount);
            } else {
              nextDpt.set(pana, Math.max(0, current - amount));
            }
          }
        }
      });
      dptRestoration = Array.from(nextDpt.entries());
    }

    if (spRestoration) setSpEntries(new Map(spRestoration));
    if (dptRestoration) setDptEntries(new Map(dptRestoration));
    
    setTransactions(prev => prev.map(t => t.id === id ? { ...t, status: 'Undone' } : t));

    toast({ 
      title: "Transaction Undone", 
      description: `Rollback successful for "${transaction.mode}". Data restored.` 
    });
  }, [transactions, spEntries, dptEntries, toast, allSpPanas, allDptPanas]);
  
  const confirmClearAllCurrentEntries = useCallback(() => {
    setSpEntries(new Map());
    setDptEntries(new Map());
    setTransactions([]);
    setSpCutoff("");
    setDptCutoff("");
    localStorage.removeItem(LOCAL_STORAGE_KEY_SESSION);
    toast({ title: "Cleared", description: "All current data cleared." });
    setIsClearConfirmOpen(false);
  }, [toast]);

  const handleGenerateReport = useCallback(() => {
    const spVal = parseFloat(spCutoff) || 0;
    const dptVal = parseFloat(dptCutoff) || 0;
    
    if (spVal === 0 && dptVal === 0) {
      toast({ title: "Invalid Cut-off", description: "Please enter a cut-off value.", variant: "destructive" });
      return;
    }

    const snapshotBefore = {
      sp: Array.from(spEntries.entries()),
      dpt: Array.from(dptEntries.entries()),
    };

    let lines: string[] = [];
    let affectedEntries: ProcessedEntry[] = [];
    let totalRemoved = 0;

    const updatedSpEntries = new Map(spEntries);
    spEntries.forEach((amount, pana) => {
      if (amount > spVal) {
        const diff = amount - spVal;
        lines.push(`${pana}=${diff}`);
        affectedEntries.push({ pana, amount: diff, tableType: "SP" });
        totalRemoved += diff;
        updatedSpEntries.set(pana, spVal);
      }
    });

    const updatedDptEntries = new Map(dptEntries);
    dptEntries.forEach((amount, pana) => {
      if (amount > dptVal) {
        const diff = amount - dptVal;
        lines.push(`${pana}=${diff}`);
        affectedEntries.push({ pana, amount: diff, tableType: "DPT" });
        totalRemoved += diff;
        updatedDptEntries.set(pana, dptVal);
      }
    });
    
    if (affectedEntries.length > 0) {
      const reportStr = [...lines, `Total = ${totalRemoved}`].join("\n");
      setGeneratedReport(reportStr);
      
      setSpEntries(updatedSpEntries);
      setDptEntries(updatedDptEntries);
      
      setTransactions(prev => {
        const lockedPrev = prev.map(t => ({ ...t, status: 'Locked' as const }));
        
        const reportTransaction: Transaction = {
          id: `cutoff-${Date.now()}`,
          timestamp: Date.now(),
          mode: "Cutoff Applied",
          category: spVal > 0 ? (dptVal > 0 ? "Both" : "SP") : "DPT",
          entries: affectedEntries,
          summary: `SP Cut: ${spVal} | DPT Cut: ${dptVal}`,
          isReport: true,
          status: 'Active',
          cutoffAmount: spVal || dptVal,
          spCutoffAmount: spVal,
          dptCutoffAmount: dptVal,
          cutoffTarget: spVal > 0 ? (dptVal > 0 ? "Both" : "SP") : "DPT",
          affectedCount: affectedEntries.length,
          reportText: reportStr,
          snapshotBefore: snapshotBefore
        };
        return [reportTransaction, ...lockedPrev];
      });
      
      setSpCutoff("");
      setDptCutoff("");
      
      setIsReportDialogOpen(true);
      toast({ title: "Cutoff Applied", description: `${affectedEntries.length} entries adjusted.` });
    } else {
      toast({ title: "No Change", description: "No entries exceed the specified cut-offs." });
    }
  }, [spEntries, dptEntries, spCutoff, dptCutoff, toast]);

  const handleCopyCurrentData = useCallback(async () => {
    let lines: string[] = [];
    
    spEntries.forEach((amount, pana) => {
      if (amount > 0) {
        lines.push(`${pana}=${amount}`);
      }
    });

    dptEntries.forEach((amount, pana) => {
      if (amount > 0) {
        lines.push(`${pana}=${amount}`);
      }
    });

    if (lines.length === 0) {
      toast({ title: "No Data", description: "There is no entry to copy." });
      return;
    }

    const textToCopy = [...lines, `Total = ${totalAmount}`].join("\n");
    try {
      await navigator.clipboard.writeText(textToCopy);
      toast({
        title: "Data Copied!",
        description: "Current table data has been copied to clipboard.",
      });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Copy Failed",
        description: "Could not copy data to clipboard.",
      });
    }
  }, [spEntries, dptEntries, totalAmount, toast]);

  const handleSaveData = useCallback(() => {
    const defaultName = `Record ${new Date().toLocaleString()}`;
    const name = window.prompt("Enter a name for this record:", defaultName);
    
    if (name === null) return; 
    
    const recordName = name.trim() || "Untitled";
    
    const newRecord: SavedRecord = {
      id: `record-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: recordName,
      timestamp: Date.now(),
      spEntries: Array.from(spEntries.entries()),
      dptEntries: Array.from(dptEntries.entries()),
      transactions: [...transactions],
      totalAmount
    };
    
    setSavedRecords(prev => [newRecord, ...prev]);
    toast({ title: "Record Saved", description: `"${recordName}" saved successfully.` });
  }, [spEntries, dptEntries, transactions, totalAmount, toast]);

  const handleLoadRecord = useCallback((record: SavedRecord) => {
    setSpEntries(new Map(record.spEntries));
    setDptEntries(new Map(record.dptEntries));
    setTransactions([...record.transactions]);
    setActiveView("dashboard");
    toast({ title: "Loaded", description: `"${record.name}" loaded.` });
  }, [toast]);

  const handleDeleteRecord = useCallback((id: string) => {
    setSavedRecords(prev => prev.filter(r => r.id !== id));
    toast({ title: "Deleted", description: "Record removed." });
  }, [toast]);

  const handleCopyToClipboard = useCallback(async (text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Copied to clipboard!",
        description: "The report has been copied to your clipboard.",
      });
    } catch (err) {
      toast({
        title: "Failed to copy",
        description: "Could not copy to clipboard.",
        variant: "destructive",
      });
    }
  }, [toast]);

  const handleMenuItemClick = (view: string, mode?: string) => {
    setActiveView(view);
    if (mode) {
      setActiveEntryMode(mode);
    } else if (view === "subtraction") {
      setActiveEntryMode("multi-pana");
    }
    setOpenMobile(false);
  };

  const handleAdminTabClick = () => {
    if (isAdmin) {
      handleMenuItemClick("admin_dashboard");
    } else {
      setAdminPromptPin("");
      setAdminPromptError("");
      setIsAdminPromptOpen(true);
    }
  };

  const handleAdminPromptVerify = () => {
    const success = loginAdmin(adminPromptPin);
    if (success) {
      setIsAdminPromptOpen(false);
      handleMenuItemClick("admin_dashboard");
    } else {
      setAdminPromptError("Invalid Admin Passkey. Please try again.");
    }
  };

  const getStatusBadge = (status: TransactionStatus) => {
    switch(status) {
      case 'Active': return <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20"><CheckCircle2 className="w-3 h-3 mr-1" /> Active</Badge>;
      case 'Undone': return <Badge variant="secondary" className="opacity-50"><RotateCcw className="w-3 h-3 mr-1" /> Undone</Badge>;
      case 'Locked': return <Badge variant="outline" className="bg-amber-500/10 text-amber-500 border-amber-500/20"><Lock className="w-3 h-3 mr-1" /> Locked</Badge>;
    }
  };

  const cutoffHistory = useMemo(() => transactions.filter(t => t.isReport), [transactions]);

  return (
    <div className="flex min-h-screen w-full bg-background">
      <Sidebar collapsible="icon" variant="sidebar">
        <SidebarHeader className="p-4 border-b border-sidebar-border">
          <div className="flex items-center gap-2 font-bold text-primary">
            <LayoutDashboard className="w-6 h-6" />
            <span className="group-data-[collapsible=icon]:hidden">SK Online</span>
          </div>
        </SidebarHeader>
        <SidebarContent>
          {isAdmin ? (
            <SidebarGroup>
              <SidebarGroupLabel className="text-primary font-bold tracking-wider">ADMIN SYSTEMS</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton 
                      isActive={activeView === "admin_dashboard" && adminActiveTab === "overview"} 
                      onClick={() => {
                        setActiveView("admin_dashboard");
                        setAdminActiveTab("overview");
                        setOpenMobile(false);
                      }}
                    >
                      <LayoutDashboard /><span>System Overview</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>

                  <SidebarMenuItem>
                    <SidebarMenuButton 
                      isActive={activeView === "admin_dashboard" && adminActiveTab === "audit_security"} 
                      onClick={() => {
                        setActiveView("admin_dashboard");
                        setAdminActiveTab("audit_security");
                        setOpenMobile(false);
                      }}
                    >
                      <ShieldCheck /><span>System License Audit Security</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>

                  <SidebarMenuItem>
                    <SidebarMenuButton 
                      isActive={activeView === "admin_dashboard" && adminActiveTab === "db_stats"} 
                      onClick={() => {
                        setActiveView("admin_dashboard");
                        setAdminActiveTab("db_stats");
                        setOpenMobile(false);
                      }}
                    >
                      <Activity /><span>Database Stats</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>

                  <SidebarMenuItem>
                    <SidebarMenuButton 
                      isActive={activeView === "admin_dashboard" && adminActiveTab === "provisioner"} 
                      onClick={() => {
                        setActiveView("admin_dashboard");
                        setAdminActiveTab("provisioner");
                        setOpenMobile(false);
                      }}
                    >
                      <KeyRound /><span>Single Licensing</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>

                  <SidebarMenuItem>
                    <SidebarMenuButton 
                      isActive={activeView === "admin_dashboard" && adminActiveTab === "bulk_licensing"} 
                      onClick={() => {
                        setActiveView("admin_dashboard");
                        setAdminActiveTab("bulk_licensing");
                        setOpenMobile(false);
                      }}
                    >
                      <Sparkles /><span>Bulk Corporate Licensing</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>

                  <SidebarMenuItem>
                    <SidebarMenuButton 
                      isActive={activeView === "admin_dashboard" && adminActiveTab === "extension_parameters"} 
                      onClick={() => {
                        setActiveView("admin_dashboard");
                        setAdminActiveTab("extension_parameters");
                        setOpenMobile(false);
                      }}
                    >
                      <Calendar /><span>Extension Parameters</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>

                  <SidebarMenuItem>
                    <SidebarMenuButton 
                      isActive={activeView === "admin_dashboard" && adminActiveTab === "directory"} 
                      onClick={() => {
                        setActiveView("admin_dashboard");
                        setAdminActiveTab("directory");
                        setOpenMobile(false);
                      }}
                    >
                      <Database /><span>Licenses Directory</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>

                  <SidebarMenuItem>
                    <SidebarMenuButton 
                      isActive={activeView === "admin_dashboard" && adminActiveTab === "logs"} 
                      onClick={() => {
                        setActiveView("admin_dashboard");
                        setAdminActiveTab("logs");
                        setOpenMobile(false);
                      }}
                    >
                      <History /><span>Audit Logs</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>

                  <SidebarMenuItem>
                    <SidebarMenuButton 
                      onClick={() => {
                        logoutAdmin();
                        setOpenMobile(false);
                      }}
                      className="text-rose-400 hover:text-rose-300 hover:bg-rose-950/20"
                    >
                      <LogOut className="text-rose-400" /><span>Logout Admin</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ) : (
            <>
              <SidebarGroup>
                <SidebarGroupLabel>Navigation</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton isActive={activeView === "dashboard"} onClick={() => handleMenuItemClick("dashboard")}>
                        <Calculator /><span>Dashboard</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton isActive={activeView === "subtraction"} onClick={() => handleMenuItemClick("subtraction")}>
                        <MinusCircle /><span>Subtraction</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton isActive={activeView === "transactions"} onClick={() => handleMenuItemClick("transactions")}>
                        <ReceiptText /><span>Transactions</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton isActive={activeView === "cutoff_history"} onClick={() => handleMenuItemClick("cutoff_history")}>
                        <Clock /><span>Cutoff History</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton isActive={activeView === "saved_data"} onClick={() => handleMenuItemClick("saved_data")}>
                        <History /><span>Saved Data</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton isActive={activeView === "admin_dashboard"} onClick={handleAdminTabClick}>
                        <ShieldCheck className={cn("text-primary/95", !isAdmin && "opacity-70")} />
                        <span className="flex items-center justify-between w-full">
                          <span>Admin Dashboard</span>
                          {!isAdmin && <Lock className="w-3.5 h-3.5 text-muted-foreground opacity-60 shrink-0" />}
                        </span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
              <SidebarGroup>
                <SidebarGroupLabel>Entry Modes</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {[
                      { id: "multi-pana", label: "Multi-Pana", icon: PlusCircle },
                      { id: "pana-amount", label: "Pana=Amount", icon: List },
                      { id: "family-entry", label: "Family Entry", icon: Users },
                      { id: "digit-entry", label: "SP/DPT", icon: Hash },
                      { id: "chart-game", label: "Chart Game", icon: BarChart3 },
                      { id: "moter-pana", label: "Moter Pana", icon: Zap },
                      { id: "common-game", label: "SP/DPT Common", icon: List },
                      { id: "cycle-pana", label: "Cycle Pana", icon: RotateCcw },
                    ].map(mode => (
                      <SidebarMenuItem key={mode.id}>
                        <SidebarMenuButton 
                          isActive={activeView === "dashboard" && activeEntryMode === mode.id} 
                          onClick={() => handleMenuItemClick("dashboard", mode.id)}
                        >
                          <mode.icon /><span>{mode.label}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </>
          )}
        </SidebarContent>
        <SidebarFooter className="p-4 border-t border-sidebar-border text-xs text-muted-foreground text-center">
          <FooterCopyright />
        </SidebarFooter>
      </Sidebar>

      <SidebarInset>
        <header className="flex h-16 items-center gap-4 border-b bg-card px-6 sticky top-0 z-10 shadow-sm">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-4" />
          <h2 className="text-xl font-bold text-primary capitalize">
            {activeView.replace('_', ' ')}
          </h2>
        </header>

        <main className="flex-1 overflow-auto p-6 md:p-10">
          <div className="container mx-auto">
            {activeView === "dashboard" || activeView === "subtraction" ? (
              <>
                <div className="mb-12">
                  <EntryForm 
                    onEntriesUpdate={handleEntriesUpdate} 
                    allSpPanas={allSpPanas} 
                    allDptPanas={allDptPanas} 
                    activeTab={activeEntryMode}
                    visibleTabs={activeView === "subtraction" ? ["multi-pana", "pana-amount"] : undefined}
                  />
                </div>
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 mb-20">
                  <InteractiveTable title="SP Table" panaStructure={spDataStore} entries={spEntries} digitPrefixes={digitPrefixes} />
                  <InteractiveTable title="DPT Table" panaStructure={dptDataStore} entries={dptEntries} digitPrefixes={digitPrefixes} />
                </div>
                <Card className="shadow-lg border-border">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="text-2xl font-bold text-primary">Summary & Actions</CardTitle>
                    <Button 
                      variant="outline" 
                      size="icon" 
                      className="rounded-full border-primary text-primary hover:bg-primary/10"
                      onClick={handleCopyCurrentData}
                      title="Copy current data"
                    >
                      <ClipboardCopy className="h-5 w-5" />
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="text-4xl font-black">Total: <span className="text-accent">{totalAmount.toLocaleString()}</span></div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2"><Label>SP Cut-off</Label><Input type="number" inputMode="numeric" value={spCutoff} onChange={e => setSpCutoff(e.target.value)} /></div>
                      <div className="space-y-2"><Label>DPT Cut-off</Label><Input type="number" inputMode="numeric" value={dptCutoff} onChange={e => setDptCutoff(e.target.value)} /></div>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-4">
                      <Button onClick={handleGenerateReport} variant="outline" className="flex-1 h-12 font-bold"><ReceiptText className="mr-2 h-5 w-5" /> APPLY CUTOFF</Button>
                      <Button onClick={handleSaveData} variant="default" className="flex-1 h-12"><Save className="mr-2 h-5 w-5" /> Save</Button>
                      <AlertDialog open={isClearConfirmOpen} onOpenChange={setIsClearConfirmOpen}>
                        <AlertDialogTrigger asChild><Button variant="destructive" className="flex-1 h-12"><Trash2 className="mr-2 h-5 w-5" /> Clear</Button></AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader><AlertDialogTitle>Clear All Entries?</AlertDialogTitle></AlertDialogHeader>
                          <AlertDialogFooter><AlertDialogCancel>No</AlertDialogCancel><AlertDialogAction onClick={confirmClearAllCurrentEntries}>Yes</AlertDialogAction></AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </CardContent>
                </Card>
              </>
            ) : activeView === "transactions" ? (
              <Card className="shadow-lg">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <ReceiptText className="w-6 h-6 text-primary" />
                      Transaction History
                    </CardTitle>
                    <Badge variant="outline" className="text-muted-foreground">Latest first</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  {transactions.length > 0 ? (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Time</TableHead>
                            <TableHead>Mode</TableHead>
                            <TableHead>Details</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Action</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {transactions.map((t) => (
                            <TableRow key={t.id} className={cn(t.status === 'Undone' && "opacity-40")}>
                              <TableCell className="text-xs whitespace-nowrap">
                                <div className="font-semibold">{new Date(t.timestamp).toLocaleDateString()}</div>
                                <div className="text-muted-foreground">{new Date(t.timestamp).toLocaleTimeString()}</div>
                              </TableCell>
                              <TableCell>
                                <div className="font-bold flex items-center gap-1">
                                  {t.mode}
                                  {t.category && (
                                    <Badge variant="outline" className={cn(
                                      "text-[10px] uppercase ml-1 px-1 h-4",
                                      t.category === "SP" ? "text-primary border-primary" : 
                                      t.category === "DPT" ? "text-accent border-accent" : ""
                                    )}>
                                      {t.category}
                                    </Badge>
                                  )}
                                  {t.isReport && <Badge variant="secondary" className="text-[10px] uppercase font-black ml-1">Cutoff</Badge>}
                                </div>
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground max-w-[400px]">
                                <div className="pr-2 text-[10px] leading-tight font-mono">
                                  {t.isReport || t.summary ? (
                                    <div className="font-bold text-primary">{t.summary}</div>
                                  ) : t.mode.includes("Pana=Amount") ? (
                                    <div className="flex flex-wrap gap-2 py-1">
                                      {t.entries.map((e, idx) => (
                                        <div key={idx} className="bg-muted/50 px-1 rounded whitespace-nowrap">{e.pana}={e.amount}</div>
                                      ))}
                                    </div>
                                  ) : t.mode.includes("Multi-Pana") ? (
                                    <div className="py-1">
                                      {Array.from({ length: Math.ceil(t.entries.length / 10) }).map((_, rowIndex) => (
                                        <div key={rowIndex} className="flex gap-x-1 whitespace-nowrap">
                                          {t.entries.slice(rowIndex * 10, (rowIndex + 1) * 10).map((e, idx) => (
                                            <span key={idx}>
                                              {e.pana}{((rowIndex * 10 + idx) < t.entries.length - 1) ? ',' : ''}
                                            </span>
                                          ))}
                                        </div>
                                      ))}
                                      <div className="text-primary font-bold mt-1">(@ {t.entries[0]?.amount})</div>
                                    </div>
                                  ) : (
                                    t.entries && t.entries.length > 0 && (
                                      <div className="flex flex-wrap gap-x-2 py-1">
                                        {t.entries.map((e, idx) => (
                                          <span key={idx}>{e.pana}={e.amount}</span>
                                        ))}
                                      </div>
                                    )
                                  )}
                                  {!t.summary && (!t.entries || t.entries.length === 0) && !t.isReport && (
                                    <span>General Entry</span>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell>
                                {t.isReport ? getStatusBadge(t.status) : null}
                              </TableCell>
                              <TableCell className="text-right">
                                {t.status === 'Active' ? (
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    onClick={() => handleDeleteTransaction(t.id)}
                                    className="border-primary text-primary hover:bg-primary/10"
                                  >
                                    <Undo2 className="h-4 w-4 mr-1" /> Undo
                                  </Button>
                                ) : t.status === 'Locked' ? (
                                  <div className="flex items-center justify-end text-xs text-muted-foreground gap-1 italic">
                                    <AlertCircle className="w-3 h-3" /> Locked
                                  </div>
                                ) : (
                                  <div className="text-xs text-muted-foreground italic">Restored</div>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  ) : <div className="text-center py-20 text-muted-foreground">No recent transactions found.</div>}
                </CardContent>
              </Card>
            ) : activeView === "cutoff_history" ? (
              <Card className="shadow-lg">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <Clock className="w-6 h-6 text-primary" />
                      Cutoff History
                    </CardTitle>
                    <Badge variant="outline" className="text-muted-foreground">Historical Reports</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  {cutoffHistory.length > 0 ? (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Time</TableHead>
                            <TableHead>Target</TableHead>
                            <TableHead>SP Cutoff</TableHead>
                            <TableHead>DPT Cutoff</TableHead>
                            <TableHead className="text-right">Action</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {cutoffHistory.map((t) => (
                            <TableRow key={t.id} className={cn(t.status === 'Undone' && "opacity-30")}>
                              <TableCell className="font-medium">
                                {new Date(t.timestamp).toLocaleDateString()}
                              </TableCell>
                              <TableCell className="text-muted-foreground">
                                {new Date(t.timestamp).toLocaleTimeString()}
                              </TableCell>
                              <TableCell>
                                <div className="font-bold">{t.cutoffTarget || "N/A"}</div>
                              </TableCell>
                              <TableCell className="font-mono text-primary">
                                {t.spCutoffAmount || 0}
                              </TableCell>
                              <TableCell className="font-mono text-accent">
                                {t.dptCutoffAmount || 0}
                              </TableCell>
                              <TableCell className="text-right">
                                <Button 
                                  variant="outline" 
                                  size="sm" 
                                  disabled={!t.reportText}
                                  onClick={() => t.reportText && handleCopyToClipboard(t.reportText)}
                                  className="h-8"
                                >
                                  <Copy className="h-3.5 w-3.5 mr-1" /> Copy Report
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  ) : <div className="text-center py-20 text-muted-foreground">No cutoff history found.</div>}
                </CardContent>
              </Card>
            ) : activeView === "saved_data" ? (
              <Card className="shadow-lg">
                <CardHeader><CardTitle>Saved Records</CardTitle></CardHeader>
                <CardContent>
                  {savedRecords.length > 0 ? (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Date</TableHead><TableHead className="text-right">Total</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                        <TableBody>
                          {savedRecords.map(r => (
                            <TableRow key={r.id}>
                              <TableCell className="font-bold">{r.name}</TableCell>
                              <TableCell className="text-sm whitespace-nowrap">{new Date(r.timestamp).toLocaleString()}</TableCell>
                              <TableCell className="text-right font-bold text-accent">{r.totalAmount.toLocaleString()}</TableCell>
                              <TableCell className="text-right space-x-2 whitespace-nowrap">
                                <Button variant="outline" size="sm" onClick={() => handleLoadRecord(r)}><Upload className="h-4 w-4" /> Load</Button>
                                <Button variant="ghost" size="sm" onClick={() => handleDeleteRecord(r.id)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  ) : <div className="text-center py-20 text-muted-foreground">No saved records found.</div>}
                </CardContent>
              </Card>
            ) : activeView === "admin_dashboard" ? (
              <AdminDashboard activeTab={adminActiveTab} onTabChange={setAdminActiveTab} />
            ) : null}
          </div>
        </main>
      </SidebarInset>
      <CustomReportDialog isOpen={isReportDialogOpen} onClose={() => setIsReportDialogOpen(false)} reportText={generatedReport} />

      <Dialog open={isAdminPromptOpen} onOpenChange={setIsAdminPromptOpen}>
        <DialogContent className="sm:max-w-[425px] bg-[#12141c] text-slate-100 border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-primary flex items-center gap-2">
              <ShieldCheck className="w-6 h-6" />
              AUTHENTICATE ADMIN
            </DialogTitle>
            <DialogDescription className="text-slate-400">
              Please enter the master verification pin to unlock the Admin Dashboard.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="admin-pin" className="text-sm font-bold text-slate-300">
                ADMIN PASSKEY
              </Label>
              <Input
                id="admin-pin"
                type="password"
                placeholder="Enter admin pin"
                className="col-span-3 bg-[#1b1e2b] border-slate-700 text-slate-100 focus-visible:ring-primary focus-visible:border-primary font-mono placeholder:text-slate-500 h-11"
                value={adminPromptPin}
                onChange={(e) => setAdminPromptPin(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleAdminPromptVerify();
                  }
                }}
                autoFocus
              />
              {adminPromptError && (
                <p className="text-xs font-bold text-red-400 mt-1">{adminPromptError}</p>
              )}
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="ghost"
              onClick={() => setIsAdminPromptOpen(false)}
              className="border border-slate-700 hover:bg-slate-800 text-slate-300"
              type="button"
            >
              Cancel
            </Button>
            <Button
              onClick={handleAdminPromptVerify}
              className="bg-primary text-black font-bold hover:bg-primary-hover"
              type="button"
            >
              Verify Passkey
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
