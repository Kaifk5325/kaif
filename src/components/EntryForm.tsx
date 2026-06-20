
"use client";

import { useEffect } from "react";
import { useForm, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { panaToFamilyMap, digitPrefixes as appDigitPrefixes, spDataStore, dptDataStore, chartGameDataStore, chartGameTypes, commonPanaDataStore, generateCyclePanas } from "@/lib/data";

export interface ProcessedEntry {
  pana: string;
  amount: number;
  tableType?: "SP" | "DPT" | "Both";
}

interface EntryFormProps {
  onEntriesUpdate: (newEntries: ProcessedEntry[], mode: string, summary?: string, category?: string) => void;
  allSpPanas: Set<string>;
  allDptPanas: Set<string>;
  activeTab: string;
  visibleTabs?: string[];
}

const multiEntrySchema = z.object({
  panasString: z.string().min(1, "Pana input cannot be empty."),
  amount: z.preprocess(val => (val === "" ? undefined : Number(val)), z.number().min(1)),
});

const cycleEntrySchema = z.object({
  cpString: z.string().min(1, "Cycle Pana input cannot be empty."),
  amount: z.preprocess(val => (val === "" ? undefined : Number(val)), z.number().min(1)),
});

const panaAmountSchema = z.object({
  bulkInput: z.string().min(1, "Input cannot be empty."),
});

const familyEntrySchema = z.object({
  panasString: z.string().min(1, "Input cannot be empty."),
  amount: z.preprocess(val => (val === "" ? undefined : Number(val)), z.number().min(1)),
});

const digitEntrySchema = z.object({
  selectedDigits: z.array(z.string()).min(1, "Select at least one digit."),
  amount: z.preprocess(val => (val === "" ? undefined : Number(val)), z.number().min(1)),
  tableType: z.enum(["SP", "DPT", "Both"]),
});

const chartGameSchema = z.object({
  selectedCharts: z.array(z.string()).min(1, "Select at least one chart."),
  selectedDigits: z.array(z.string()).min(1, "Select at least one digit."),
  amount: z.preprocess(val => (val === "" ? undefined : Number(val)), z.number().min(1)),
});

const moterEntrySchema = z.object({
  digits: z.string().min(2, "At least 2 digits required."),
  amount: z.preprocess(val => (val === "" ? undefined : Number(val)), z.number().min(1)),
  moterType: z.enum(["SP", "DP", "Both"]),
});

const commonGameSchema = z.object({
  category: z.enum(["SP", "DPT", "Both"]),
  selectedDigits: z.array(z.string()).min(1, "Select at least one digit."),
  amount: z.preprocess(val => (val === "" ? undefined : Number(val)), z.number().min(1)),
});

export function EntryForm({ onEntriesUpdate, allSpPanas, allDptPanas, activeTab, visibleTabs }: EntryFormProps) {
  const { toast } = useToast();

  const multiForm = useForm<z.infer<typeof multiEntrySchema>>({ resolver: zodResolver(multiEntrySchema), defaultValues: { panasString: "", amount: "" as any } });
  const cycleForm = useForm<z.infer<typeof cycleEntrySchema>>({ resolver: zodResolver(cycleEntrySchema), defaultValues: { cpString: "", amount: "" as any } });
  const bulkForm = useForm<z.infer<typeof panaAmountSchema>>({ resolver: zodResolver(panaAmountSchema), defaultValues: { bulkInput: "" } });
  const familyForm = useForm<z.infer<typeof familyEntrySchema>>({ resolver: zodResolver(familyEntrySchema), defaultValues: { panasString: "", amount: "" as any } });
  const digitForm = useForm<z.infer<typeof digitEntrySchema>>({ resolver: zodResolver(digitEntrySchema), defaultValues: { selectedDigits: [], amount: "" as any, tableType: "Both" } });
  const chartForm = useForm<z.infer<typeof chartGameSchema>>({ resolver: zodResolver(chartGameSchema), defaultValues: { selectedCharts: [], selectedDigits: [], amount: "" as any } });
  const moterForm = useForm<z.infer<typeof moterEntrySchema>>({ resolver: zodResolver(moterEntrySchema), defaultValues: { digits: "", amount: "" as any, moterType: "SP" } });
  const commonForm = useForm<z.infer<typeof commonGameSchema>>({ resolver: zodResolver(commonGameSchema), defaultValues: { category: "SP", selectedDigits: [], amount: "" as any } });

  useEffect(() => {
    if (activeTab === "multi-pana") setTimeout(() => multiForm.setFocus("panasString"), 0);
    if (activeTab === "cycle-pana") setTimeout(() => cycleForm.setFocus("cpString"), 0);
    if (activeTab === "pana-amount") setTimeout(() => bulkForm.setFocus("bulkInput"), 0);
    if (activeTab === "moter-pana") setTimeout(() => moterForm.setFocus("digits"), 0);
    if (activeTab === "family-entry") setTimeout(() => familyForm.setFocus("panasString"), 0);
    if (activeTab === "common-game") setTimeout(() => commonForm.setFocus("amount"), 0);
  }, [activeTab, multiForm, bulkForm, moterForm, familyForm, commonForm, cycleForm]);

  const extractPanas = (str: string): string[] => {
    const trimmed = str.trim();
    if (/^\d{6,}$/.test(trimmed) && trimmed.length % 3 === 0) {
      const res = [];
      for (let i = 0; i < trimmed.length; i += 3) res.push(trimmed.substring(i, i + 3));
      return res;
    }
    return [trimmed];
  };

  const onSubmitMultiEntry: SubmitHandler<z.infer<typeof multiEntrySchema>> = (data) => {
    const rawParts = data.panasString.split(/[/+\*\s,=.:;-]+/).filter(p => p.trim() !== "");
    const newEntries: ProcessedEntry[] = [];
    const invalidPanas: string[] = [];

    rawParts.forEach(part => {
      extractPanas(part).forEach(p => {
        if (allSpPanas.has(p) || allDptPanas.has(p)) {
          newEntries.push({ pana: p, amount: data.amount });
        } else {
          invalidPanas.push(p);
        }
      });
    });

    if (invalidPanas.length > 0) {
      toast({
        variant: "destructive",
        title: "WRONG ENTRY",
        description: `The following panas are invalid: ${invalidPanas.join(", ")}`,
      });
      return;
    }

    if (newEntries.length) {
      onEntriesUpdate(newEntries, "Multi-Pana");
      multiForm.reset();
      setTimeout(() => multiForm.setFocus("panasString"), 0);
    }
  };

  const onSubmitCycleEntry: SubmitHandler<z.infer<typeof cycleEntrySchema>> = (data) => {
    const rawParts = data.cpString.split(/[/+\*\s,=.:;-]+/).filter(p => p.trim() !== "");
    const newEntries: ProcessedEntry[] = [];
    
    rawParts.forEach(part => {
      const cpCode = part.trim();
      if (cpCode.length === 2) {
        const panas = generateCyclePanas(cpCode);
        panas.forEach(p => {
          if (allSpPanas.has(p) || allDptPanas.has(p)) {
            newEntries.push({ pana: p, amount: data.amount });
          }
        });
      }
    });

    if (newEntries.length) {
      onEntriesUpdate(newEntries, "Cycle Pana", `Cycle Pana ${data.cpString} (@ ${data.amount})`);
      cycleForm.reset();
      setTimeout(() => cycleForm.setFocus("cpString"), 0);
    } else {
      toast({
        variant: "destructive",
        title: "No valid CPs",
        description: "Please enter valid 2-digit Cycle Pana codes.",
      });
    }
  };

  const onSubmitPanaAmount: SubmitHandler<z.infer<typeof panaAmountSchema>> = (data) => {
    const lines = data.bulkInput.split('\n').filter(l => l.trim() !== "");
    const intermediateEntries: { panas: string[], amount: number | null }[] = [];
    
    const hardSeparatorRegex = /[-\+&_/\.\*=×<>,@₹xX]+|rs/i;

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      let panaPart = "";
      let amountVal: number | null = null;

      if (hardSeparatorRegex.test(trimmed)) {
        const match = trimmed.match(/.*([-\+&_/\.\*=×<>,@₹xX]+|rs)(.*)$/i);
        if (match) {
          const sep = match[1];
          const lastPart = match[2].trim();
          const firstPart = trimmed.substring(0, trimmed.lastIndexOf(sep)).trim();
          
          if (/^\d+$/.test(lastPart)) {
            amountVal = parseInt(lastPart);
            panaPart = firstPart;
          } else {
            panaPart = trimmed;
          }
        } else {
          panaPart = trimmed;
        }
      } else {
        const tokens = trimmed.split(/\s+/).filter(t => t !== "");
        if (tokens.length === 2) {
          if (/^\d+$/.test(tokens[1])) {
            amountVal = parseInt(tokens[1]);
            panaPart = tokens[0];
          } else {
            panaPart = trimmed;
          }
        } else if (tokens.length > 2) {
          const lastToken = tokens[tokens.length - 1];
          if (/^\d+$/.test(lastToken) && lastToken.length !== 3) {
            amountVal = parseInt(lastToken);
            panaPart = tokens.slice(0, -1).join(' ');
          } else {
            panaPart = trimmed;
          }
        } else {
          panaPart = trimmed;
        }
      }

      if (panaPart) {
        const tokens = panaPart.split(/[^0-9]+/).filter(t => t !== "");
        const allPanasOnLine: string[] = [];
        tokens.forEach(t => allPanasOnLine.push(...extractPanas(t)));
        if (allPanasOnLine.length > 0) {
          intermediateEntries.push({ panas: allPanasOnLine, amount: amountVal });
        }
      }
    }

    const finalProcessed: ProcessedEntry[] = [];
    const invalidPanas: string[] = [];

    for (let i = 0; i < intermediateEntries.length; i++) {
      const entry = intermediateEntries[i];
      
      entry.panas.forEach(p => {
        if (!allSpPanas.has(p) && !allDptPanas.has(p)) {
          invalidPanas.push(p);
        }
      });

      if (entry.amount !== null) {
        entry.panas.forEach(p => finalProcessed.push({ pana: p, amount: entry.amount! }));
      } else {
        let j = i;
        while (j < intermediateEntries.length && intermediateEntries[j].amount === null) {
          j++;
        }
        
        const prevEntry = i > 0 ? intermediateEntries[i - 1] : null;
        const nextEntry = j < intermediateEntries.length ? intermediateEntries[j] : null;

        if (prevEntry && nextEntry && prevEntry.amount === nextEntry.amount && prevEntry.amount !== null) {
          const resolvedAmount = prevEntry.amount;
          for (let k = i; k < j; k++) {
            intermediateEntries[k].panas.forEach(p => finalProcessed.push({ pana: p, amount: resolvedAmount }));
          }
        } else if (prevEntry && !nextEntry && prevEntry.amount !== null) {
          const resolvedAmount = prevEntry.amount;
          for (let k = i; k < j; k++) {
            intermediateEntries[k].panas.forEach(p => finalProcessed.push({ pana: p, amount: resolvedAmount }));
          }
        } else if (!prevEntry && nextEntry && nextEntry.amount !== null) {
          const resolvedAmount = nextEntry.amount;
          for (let k = i; k < j; k++) {
            intermediateEntries[k].panas.forEach(p => finalProcessed.push({ pana: p, amount: resolvedAmount }));
          }
        } else {
          toast({
            variant: "destructive",
            title: "WRONG ENTRY",
            description: `Amount markers mismatch or missing for panas starting at ${intermediateEntries[i].panas[0]}.`,
          });
          return;
        }
        i = j - 1;
      }
    }

    if (invalidPanas.length > 0) {
      toast({
        variant: "destructive",
        title: "WRONG ENTRY",
        description: `The following panas are invalid: ${invalidPanas.join(", ")}`,
      });
      return;
    }

    if (finalProcessed.length > 0) {
      onEntriesUpdate(finalProcessed, "Pana=Amount");
      bulkForm.reset();
      setTimeout(() => bulkForm.setFocus("bulkInput"), 0);
    }
  };

  const onSubmitMoterEntry: SubmitHandler<z.infer<typeof moterEntrySchema>> = (data) => {
    const matkaSort = (a: string, b: string) => {
      const vA = a === "0" ? 10 : parseInt(a);
      const vB = b === "0" ? 10 : parseInt(b);
      return vA - vB;
    };
    const digits = Array.from(new Set(data.digits.replace(/\D/g, "").split(""))).sort(matkaSort);
    const newEntries: ProcessedEntry[] = [];

    const generateSP = () => {
      for (let i = 0; i < digits.length; i++) {
        for (let j = i + 1; j < digits.length; j++) {
          for (let k = j + 1; k < digits.length; k++) {
            const pana = [digits[i], digits[j], digits[k]].sort(matkaSort).join("");
            if (allSpPanas.has(pana)) newEntries.push({ pana, amount: data.amount });
          }
        }
      }
    };

    const generateDP = () => {
      for (let i = 0; i < digits.length; i++) {
        for (let j = 0; j < digits.length; j++) {
          if (i === j) continue;
          const pana = [digits[i], digits[i], digits[j]].sort(matkaSort).join("");
          if (allDptPanas.has(pana)) newEntries.push({ pana, amount: data.amount });
        }
      }
    };

    if (data.moterType === "SP") {
      generateSP();
    } else if (data.moterType === "DP") {
      generateDP();
    } else {
      generateSP();
      generateDP();
    }
    
    if (newEntries.length) {
      onEntriesUpdate(newEntries, "Moter Pana", `Moter (${data.moterType}) ${digits.join("")} (@ ${data.amount})`, data.moterType === "DP" ? "DPT" : data.moterType);
      moterForm.reset();
      setTimeout(() => moterForm.setFocus("digits"), 0);
    } else {
      toast({
        variant: "destructive",
        title: "No Combinations",
        description: "No valid panas could be generated from these digits.",
      });
    }
  };

  const onSubmitFamilyEntry: SubmitHandler<z.infer<typeof familyEntrySchema>> = (data) => {
    const rawParts = data.panasString.split(/[/+\*\s,=.:;-]+/).filter(p => p.trim() !== "");
    const newEntries: ProcessedEntry[] = [];
    const invalidPanas: string[] = [];
    
    rawParts.forEach(part => {
      extractPanas(part).forEach(p => {
        const family = panaToFamilyMap.get(p);
        if (family) {
          family.forEach(member => {
            newEntries.push({ pana: member, amount: data.amount });
          });
        } else if (allSpPanas.has(p) || allDptPanas.has(p)) {
          newEntries.push({ pana: p, amount: data.amount });
        } else {
          invalidPanas.push(p);
        }
      });
    });

    if (invalidPanas.length > 0) {
      toast({
        variant: "destructive",
        title: "WRONG ENTRY",
        description: `The following base panas are invalid: ${invalidPanas.join(", ")}`,
      });
      return;
    }

    if (newEntries.length) {
      onEntriesUpdate(newEntries, "Family Entry", `Family Entry for ${data.panasString} (@ ${data.amount})`);
      familyForm.reset();
      setTimeout(() => familyForm.setFocus("panasString"), 0);
    }
  };

  const onSubmitDigitEntry: SubmitHandler<z.infer<typeof digitEntrySchema>> = (data) => {
    const newEntries: ProcessedEntry[] = [];
    data.selectedDigits.forEach(digit => {
      const spPanas = spDataStore[digit] || [];
      const dptPanas = dptDataStore[digit] || [];
      
      if (data.tableType === "SP" || data.tableType === "Both") {
        spPanas.forEach(p => newEntries.push({ pana: p, amount: data.amount, tableType: "SP" }));
      }
      if (data.tableType === "DPT" || data.tableType === "Both") {
        dptPanas.forEach(p => newEntries.push({ pana: p, amount: data.amount, tableType: "DPT" }));
      }
    });

    if (newEntries.length) {
      onEntriesUpdate(newEntries, "Digit Entry", `Digit(s) ${data.selectedDigits.join(",")} (@ ${data.amount})`, data.tableType);
      digitForm.reset();
    }
  };

  const onSubmitChartGame: SubmitHandler<z.infer<typeof chartGameSchema>> = (data) => {
    const newEntries: ProcessedEntry[] = [];
    data.selectedCharts.forEach(chartName => {
      const chart = chartGameDataStore[chartName];
      if (!chart) return;
      data.selectedDigits.forEach(digit => {
        const panas = chart[digit] || [];
        panas.forEach(p => {
          newEntries.push({ pana: p, amount: data.amount });
        });
      });
    });

    if (newEntries.length) {
      onEntriesUpdate(newEntries, "Chart Game", `Charts ${data.selectedCharts.join(", ")} for Digits ${data.selectedDigits.join(", ")} (@ ${data.amount})`);
      chartForm.reset();
    }
  };

  const onSubmitCommonGame: SubmitHandler<z.infer<typeof commonGameSchema>> = (data) => {
    const categories = data.category === "Both" ? ["SP", "DPT"] : [data.category];
    const newEntries: ProcessedEntry[] = [];

    categories.forEach(cat => {
      const categoryData = commonPanaDataStore[cat];
      if (!categoryData) return;

      data.selectedDigits.forEach(digit => {
        const panas = categoryData[digit] || [];
        panas.forEach(p => {
          newEntries.push({ pana: p, amount: data.amount });
        });
      });
    });

    if (newEntries.length) {
      onEntriesUpdate(newEntries, "Common Game", `${data.category} Common for Digits ${data.selectedDigits.join(",")} (@ ${data.amount})`, data.category);
      commonForm.reset({ category: data.category, selectedDigits: [], amount: "" as any });
      setTimeout(() => commonForm.setFocus("amount"), 0);
    }
  };

  const isModeVisible = (modeId: string) => {
    if (!visibleTabs) return true;
    return visibleTabs.includes(modeId);
  };

  return (
    <Card className="bg-card border-border shadow-lg">
      <CardHeader>
        <CardTitle className="text-primary font-bold">Entry Mode</CardTitle>
      </CardHeader>
      <CardContent>
        {activeTab === "multi-pana" && isModeVisible("multi-pana") && (
          <Form {...multiForm}>
            <form onSubmit={multiForm.handleSubmit(onSubmitMultiEntry)} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField control={multiForm.control} name="panasString" render={({field}) => <FormItem><FormLabel>Panas</FormLabel><Input placeholder="e.g., 120, 230, 450" inputMode="numeric" {...field} /></FormItem>} />
                <FormField control={multiForm.control} name="amount" render={({field}) => <FormItem><FormLabel>Amount</FormLabel><Input type="number" inputMode="numeric" {...field} /></FormItem>} />
              </div>
              <Button type="submit" className="w-full">Process Entries</Button>
            </form>
          </Form>
        )}

        {activeTab === "cycle-pana" && isModeVisible("cycle-pana") && (
          <Form {...cycleForm}>
            <form onSubmit={cycleForm.handleSubmit(onSubmitCycleEntry)} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField control={cycleForm.control} name="cpString" render={({field}) => <FormItem><FormLabel>Cycle Panas (2 digits)</FormLabel><Input placeholder="e.g., 14, 25" inputMode="numeric" {...field} /></FormItem>} />
                <FormField control={cycleForm.control} name="amount" render={({field}) => <FormItem><FormLabel>Amount</FormLabel><Input type="number" inputMode="numeric" {...field} /></FormItem>} />
              </div>
              <Button type="submit" className="w-full">Add Cycle Panas</Button>
            </form>
          </Form>
        )}
        
        {activeTab === "pana-amount" && isModeVisible("pana-amount") && (
          <Form {...bulkForm}>
            <form onSubmit={bulkForm.handleSubmit(onSubmitPanaAmount)} className="space-y-4">
              <FormField control={bulkForm.control} name="bulkInput" render={({field}) => (
                <FormItem>
                  <FormLabel>Pana=Amount (Bulk)</FormLabel>
                  <FormControl>
                    <Textarea 
                      rows={10} 
                      {...field} 
                      inputMode="numeric"
                      placeholder="e.g., 200=100 340x100 445rs50 600@100" 
                      className="bg-input text-foreground text-lg resize-none min-h-[250px]"
                    />
                  </FormControl>
                </FormItem>
              )} />
              <Button type="submit" className="w-full">Process Bulk</Button>
            </form>
          </Form>
        )}

        {activeTab === "moter-pana" && isModeVisible("moter-pana") && (
          <Form {...moterForm}>
            <form onSubmit={moterForm.handleSubmit(onSubmitMoterEntry)} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField control={moterForm.control} name="digits" render={({field}) => <FormItem><FormLabel>Digits</FormLabel><Input {...field} inputMode="numeric" placeholder="12345" /></FormItem>} />
                <FormField control={moterForm.control} name="amount" render={({field}) => <FormItem><FormLabel>Amount</FormLabel><Input type="number" inputMode="numeric" {...field} /></FormItem>} />
              </div>
              <FormField control={moterForm.control} name="moterType" render={({field}) => (
                <FormItem className="space-y-3">
                  <FormLabel>Pana Type</FormLabel>
                  <FormControl>
                    <RadioGroup onValueChange={field.onChange} defaultValue={field.value} className="flex gap-4">
                      <FormItem className="flex items-center space-x-2 space-y-0">
                        <FormControl><RadioGroupItem value="SP" /></FormControl>
                        <FormLabel className="font-normal">SP</FormLabel>
                      </FormItem>
                      <FormItem className="flex items-center space-x-2 space-y-0">
                        <FormControl><RadioGroupItem value="DP" /></FormControl>
                        <FormLabel className="font-normal">DP</FormLabel>
                      </FormItem>
                      <FormItem className="flex items-center space-x-2 space-y-0">
                        <FormControl><RadioGroupItem value="Both" /></FormControl>
                        <FormLabel className="font-normal">Both</FormLabel>
                      </FormItem>
                    </RadioGroup>
                  </FormControl>
                </FormItem>
              )} />
              <Button type="submit" className="w-full">Generate Moter</Button>
            </form>
          </Form>
        )}

        {activeTab === "family-entry" && isModeVisible("family-entry") && (
          <Form {...familyForm}>
            <form onSubmit={familyForm.handleSubmit(onSubmitFamilyEntry)} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField control={familyForm.control} name="panasString" render={({field}) => <FormItem><FormLabel>Pana</FormLabel><Input placeholder="e.g., 120" inputMode="numeric" {...field} /></FormItem>} />
                <FormField control={familyForm.control} name="amount" render={({field}) => <FormItem><FormLabel>Amount</FormLabel><Input type="number" inputMode="numeric" {...field} /></FormItem>} />
              </div>
              <Button type="submit" className="w-full">Add Family</Button>
            </form>
          </Form>
        )}

        {activeTab === "digit-entry" && isModeVisible("digit-entry") && (
          <Form {...digitForm}>
            <form onSubmit={digitForm.handleSubmit(onSubmitDigitEntry)} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField control={digitForm.control} name="selectedDigits" render={({field}) => (
                  <FormItem>
                    <FormLabel>Select Digits</FormLabel>
                    <div className="grid grid-cols-5 gap-2">
                      {appDigitPrefixes.map(d => (
                        <div key={d} className="flex items-center space-x-2">
                          <Checkbox 
                            id={`digit-${d}`}
                            checked={field.value.includes(d)}
                            onCheckedChange={(checked) => {
                              const newValue = checked 
                                ? [...field.value, d] 
                                : field.value.filter(v => v !== d);
                              field.onChange(newValue);
                            }}
                          />
                          <Label htmlFor={`digit-${d}`} className="cursor-pointer">{d}</Label>
                        </div>
                      ))}
                    </div>
                  </FormItem>
                )} />
                <div className="space-y-4">
                  <FormField control={digitForm.control} name="amount" render={({field}) => <FormItem><FormLabel>Amount</FormLabel><Input type="number" inputMode="numeric" {...field} /></FormItem>} />
                  <FormField control={digitForm.control} name="tableType" render={({field}) => (
                    <FormItem>
                      <FormLabel>Table Type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Select Table" /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="Both">Both</SelectItem>
                          <SelectItem value="SP">SP Only</SelectItem>
                          <SelectItem value="DPT">DPT Only</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                </div>
              </div>
              <Button type="submit" className="w-full">Add Digits</Button>
            </form>
          </Form>
        )}

        {activeTab === "chart-game" && isModeVisible("chart-game") && (
          <Form {...chartForm}>
            <form onSubmit={chartForm.handleSubmit(onSubmitChartGame)} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField control={chartForm.control} name="selectedCharts" render={({field}) => (
                  <FormItem>
                    <FormLabel>Select Charts</FormLabel>
                    <div className="grid grid-cols-2 gap-2">
                      {chartGameTypes.map(t => (
                        <div key={t} className="flex items-center space-x-2">
                          <Checkbox 
                            id={`chart-type-${t}`}
                            checked={field.value.includes(t)}
                            onCheckedChange={(checked) => {
                              const newValue = checked 
                                ? [...field.value, t] 
                                : field.value.filter(v => v !== t);
                              field.onChange(newValue);
                            }}
                          />
                          <Label htmlFor={`chart-type-${t}`} className="cursor-pointer text-xs">{t}</Label>
                        </div>
                      ))}
                    </div>
                  </FormItem>
                )} />
                <FormField control={chartForm.control} name="selectedDigits" render={({field}) => (
                  <FormItem>
                    <FormLabel>Select Digits</FormLabel>
                    <div className="grid grid-cols-5 gap-2">
                      {appDigitPrefixes.map(d => (
                        <div key={d} className="flex items-center space-x-2">
                          <Checkbox 
                            id={`chart-digit-${d}`}
                            checked={field.value.includes(d)}
                            onCheckedChange={(checked) => {
                              const newValue = checked 
                                ? [...field.value, d] 
                                : field.value.filter(v => v !== d);
                              field.onChange(newValue);
                            }}
                          />
                          <Label htmlFor={`chart-digit-${d}`} className="cursor-pointer">{d}</Label>
                        </div>
                      ))}
                    </div>
                  </FormItem>
                )} />
              </div>
              <FormField control={chartForm.control} name="amount" render={({field}) => <FormItem><FormLabel>Amount</FormLabel><Input type="number" inputMode="numeric" {...field} /></FormItem>} />
              <Button type="submit" className="w-full">Process Chart</Button>
            </form>
          </Form>
        )}

        {activeTab === "common-game" && isModeVisible("common-game") && (
          <Form {...commonForm}>
            <form onSubmit={commonForm.handleSubmit(onSubmitCommonGame)} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField control={commonForm.control} name="category" render={({field}) => (
                  <FormItem className="space-y-3">
                    <FormLabel>Category</FormLabel>
                    <FormControl>
                      <RadioGroup onValueChange={field.onChange} defaultValue={field.value} className="flex gap-4">
                        <FormItem className="flex items-center space-x-2 space-y-0">
                          <FormControl><RadioGroupItem value="SP" /></FormControl>
                          <FormLabel className="font-normal">SP</FormLabel>
                        </FormItem>
                        <FormItem className="flex items-center space-x-2 space-y-0">
                          <FormControl><RadioGroupItem value="DPT" /></FormControl>
                          <FormLabel className="font-normal">DPT</FormLabel>
                        </FormItem>
                        <FormItem className="flex items-center space-x-2 space-y-0">
                          <FormControl><RadioGroupItem value="Both" /></FormControl>
                          <FormLabel className="font-normal">Both</FormLabel>
                        </FormItem>
                      </RadioGroup>
                    </FormControl>
                  </FormItem>
                )} />
                <FormField control={commonForm.control} name="selectedDigits" render={({field}) => (
                  <FormItem>
                    <FormLabel>Select Digits</FormLabel>
                    <div className="grid grid-cols-5 gap-2">
                      {appDigitPrefixes.map(d => (
                        <div key={d} className="flex items-center space-x-2">
                          <Checkbox 
                            id={`common-digit-${d}`}
                            checked={field.value.includes(d)}
                            onCheckedChange={(checked) => {
                              const newValue = checked 
                                ? [...field.value, d] 
                                : field.value.filter(v => v !== d);
                              field.onChange(newValue);
                            }}
                          />
                          <Label htmlFor={`common-digit-${d}`} className="cursor-pointer">{d}</Label>
                        </div>
                      ))}
                    </div>
                  </FormItem>
                )} />
              </div>
              <FormField control={commonForm.control} name="amount" render={({field}) => (
                <FormItem>
                  <FormLabel>Amount</FormLabel>
                  <FormControl>
                    <Input type="number" inputMode="numeric" placeholder="Enter amount" {...field} />
                  </FormControl>
                </FormItem>
              )} />
              <Button type="submit" className="w-full">Add Common Entries</Button>
            </form>
          </Form>
        )}
      </CardContent>
    </Card>
  );
}
