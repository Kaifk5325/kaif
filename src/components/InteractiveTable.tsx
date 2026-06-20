import type { PanaData } from "@/lib/data";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface InteractiveTableProps {
  title: string;
  panaStructure: PanaData;
  entries: Map<string, number>;
  digitPrefixes: string[];
}

export function InteractiveTable({ title, panaStructure, entries, digitPrefixes }: InteractiveTableProps) {
  const maxRows = Math.max(
    0,
    ...digitPrefixes.map(digit => (panaStructure[digit] ? panaStructure[digit].length : 0))
  );

  return (
    <Card className="shadow-lg border-border">
      <CardHeader>
        <CardTitle className="text-2xl font-bold text-primary">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="relative w-full overflow-auto">
          <Table className="whitespace-nowrap">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {digitPrefixes.map(digit => (
                  <TableHead 
                    key={digit} 
                    className="p-3 text-center font-black text-3xl text-primary border-2 border-primary bg-primary/20 shadow-inner"
                  >
                    {digit}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: maxRows }).map((_, rowIndex) => (
                <TableRow key={rowIndex}>
                  {digitPrefixes.map(digit => {
                    const pana = panaStructure[digit]?.[rowIndex];
                    const amount = pana ? entries.get(pana) || 0 : 0;
                    const hasEntry = amount > 0;
                    
                    return (
                      <TableCell 
                        key={`${digit}-${rowIndex}`} 
                        className={cn(
                          "p-3 text-center border border-border min-w-[80px] transition-colors",
                          hasEntry ? "bg-primary/30 border-primary" : "even:bg-card/50"
                        )}
                      >
                        {pana ? (
                          <div className="flex flex-col items-center">
                            <span className={cn("font-bold text-base", hasEntry && "text-primary-foreground")}>{pana}</span>
                            <span className={cn(
                              "text-sm font-semibold",
                              hasEntry ? "text-primary-foreground" : "text-muted-foreground"
                            )}>({amount})</span>
                          </div>
                        ) : (
                          ""
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
