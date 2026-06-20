
"use client";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Copy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface CustomReportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  reportText: string;
}

export function CustomReportDialog({ isOpen, onClose, reportText }: CustomReportDialogProps) {
  const { toast } = useToast();

  const handleCopyToClipboard = async () => {
    if (!reportText) return;
    try {
      await navigator.clipboard.writeText(reportText);
      toast({
        title: "Copied to clipboard!",
        description: "The report has been copied to your clipboard.",
      });
    } catch (err) {
      toast({
        title: "Failed to copy",
        description: "Could not copy the report to clipboard.",
        variant: "destructive",
      });
    }
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={onClose}>
      <AlertDialogContent className="max-w-2xl bg-card text-card-foreground border-border">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-2xl font-bold">Custom Generated Report</AlertDialogTitle>
          <AlertDialogDescription>
            This report shows amounts exceeding your specified cut-offs.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ScrollArea className="h-[300px] w-full rounded-md border border-input p-0 bg-background my-4">
          <Textarea
            readOnly
            value={reportText || "No report data to display."}
            className="w-full h-full text-sm font-mono p-4 resize-none border-0 focus-visible:ring-0 focus-visible:ring-offset-0"
            rows={15}
          />
        </ScrollArea>
        <AlertDialogFooter className="sm:justify-between">
          <AlertDialogCancel onClick={onClose} className="text-foreground border-foreground hover:bg-muted">Close</AlertDialogCancel>
          {reportText && (
            <Button onClick={handleCopyToClipboard} variant="default">
              <Copy className="mr-2 h-4 w-4" />
              Copy to Clipboard
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
