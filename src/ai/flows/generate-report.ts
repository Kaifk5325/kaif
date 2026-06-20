'use server';

/**
 * @fileOverview A flow to generate a natural language summary of calculated data, potentially after applying cut-offs.
 *
 * - generateReport - A function that handles the report generation process.
 * - GenerateReportInput - The input type for the generateReport function.
 * - GenerateReportOutput - The return type for the generateReport function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateReportInputSchema = z.object({
  spTableData: z.string().describe('The data from the SP table, potentially representing amounts exceeding a cut-off.'),
  dptTableData: z.string().describe('The data from the DPT table, potentially representing amounts exceeding a cut-off.'),
  totalAmount: z.number().describe('The total amount calculated from the provided table data (e.g., total excess amount).'),
  spCutAmount: z.number().optional().describe('The cut-off amount applied to SP table entries. If provided, spTableData contains amounts exceeding this value.'),
  dptCutAmount: z.number().optional().describe('The cut-off amount applied to DPT table entries. If provided, dptTableData contains amounts exceeding this value.'),
});
export type GenerateReportInput = z.infer<typeof GenerateReportInputSchema>;

const GenerateReportOutputSchema = z.object({
  report: z.string().describe('A natural language summary of the calculated data.'),
});
export type GenerateReportOutput = z.infer<typeof GenerateReportOutputSchema>;

export async function generateReport(input: GenerateReportInput): Promise<GenerateReportOutput> {
  return generateReportFlow(input);
}

const generateReportPrompt = ai.definePrompt({
  name: 'generateReportPrompt',
  input: {schema: GenerateReportInputSchema},
  output: {schema: GenerateReportOutputSchema},
  prompt: `You are an expert summarizer. You will receive data from SP and DPT tables and a total amount.
{{#if spCutAmount}}An SP cut-off of {{{spCutAmount}}} was applied. SP data below shows amounts *exceeding* this cut-off.{{/if}}
{{#if dptCutAmount}}A DPT cut-off of {{{dptCutAmount}}} was applied. DPT data below shows amounts *exceeding* this cut-off.{{/if}}
{{#unless spCutAmount}}{{#unless dptCutAmount}}The data represents all entries.{{/unless}}{{/unless}}

SP Table Data: {{{spTableData}}}
DPT Table Data: {{{dptTableData}}}
Total Amount (based on above data): {{{totalAmount}}}

Generate a concise and easy-to-understand natural language summary of the provided data. If cut-offs were applied, clearly state this in the summary and explain that the reported figures are amounts over those cut-offs.
If no data is present for a table (e.g., "No SP entries exceeding cut-off."), acknowledge that appropriately.
Present the summary clearly. For example:
"Summary of Game Data:
SP Entries (above cut-off of X, if applicable):
- Pana1: Amount1
- Pana2: Amount2
... (or "No SP entries to report / No SP entries above cut-off")
DPT Entries (above cut-off of Y, if applicable):
- PanaA: AmountA
- PanaB: AmountB
... (or "No DPT entries to report / No DPT entries above cut-off")
Total = Z"
`,
});

const generateReportFlow = ai.defineFlow(
  {
    name: 'generateReportFlow',
    inputSchema: GenerateReportInputSchema,
    outputSchema: GenerateReportOutputSchema,
  },
  async input => {
    const {output} = await generateReportPrompt(input);
    if (!output) {
        throw new Error("The AI model did not return a valid report structure.");
    }
    return output;
  }
);
