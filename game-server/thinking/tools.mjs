import { applyBatch } from "../../engine/thinking/notebook-edits.mjs";

export const toolLimit = 3;
export const requestTimeout = assistant => assistant ? 15 * 60_000 : 45_000;
// Allow for a final answer, one repair and storage overhead after any tool calls.
export const turnLease = assistant => (toolLimit + 2) * requestTimeout(assistant) + 60_000;
const operators = {
  add: (a,b) => a+b, sub: (a,b) => a-b, mult: (a,b) => a*b,
  intdiv: (a,b) => Math.trunc(a/b), floatdiv: (a,b) => a/b,
};
const object = properties => ({type:"object",properties,required:Object.keys(properties),additionalProperties:false});
const string = {type:"string"};
const list = (items,maxItems) => ({type:"array",items,maxItems});
const tool = (name,description,parameters) => ({type:"function",name,description,parameters,strict:false});

export const thinkingTools = [
  tool("preview_edits","Try ordered edits on this turn's private draft. Successful batches accumulate. Return only further edits in the final answer.",
    object({edits:list({anyOf:[object({append:string}),object({write:string}),
      object({find:string,replace:string}),object({pattern:string,replace:string})]},12)})),
  tool("calculate","Evaluate independent named postfix expressions. Numbers push values. For example [20,3,\"intdiv\"] gives 6.",
    object({expressions:list(object({name:string,rpn:list({anyOf:[
      {type:"number"},{type:"string",enum:Object.keys(operators)}
    ]},64)}),8)})),
];

const safe = n => Number.isFinite(n) && Math.abs(n) <= Number.MAX_SAFE_INTEGER;
function calculate(expressions) {
  if (!Array.isArray(expressions) || !expressions.length || expressions.length > 8)
    return {error:"Supply one to eight named expressions."};
  const results = [];
  for (const entry of expressions) {
    const {name,rpn} = entry ?? {};
    if (typeof name !== "string" || !name.trim() || name.length > 64 || results.some(r=>r.name===name)
        || Object.keys(entry).length !== 2 || !Array.isArray(rpn) || !rpn.length || rpn.length > 64)
      return {error:"Use a unique name of 1–64 characters and 1–64 RPN tokens per expression."};
    const stack = [];
    for (const token of rpn) {
      if (safe(token)) { stack.push(token); continue; }
      if (typeof token !== "string" || !Object.hasOwn(operators,token) || stack.length < 2)
        return {error:"Use numbers and binary operators with two operands."};
      const b = stack.pop(), a = stack.pop();
      if ((token === "intdiv" || token === "floatdiv") && b === 0) return {error:"Division by zero."};
      const value = operators[token](a,b);
      if (!safe(value)) return {error:"Result out of range."};
      stack.push(value);
    }
    if (stack.length !== 1) return {error:"Each expression must leave exactly one value."};
    results.push({name,value:stack[0]});
  }
  return {results};
}

export function runTool({name,args}, draft) {
  if (Object.keys(args).length !== 1) return {error:"Use the single argument in the tool definition."};
  if (name === "preview_edits") return applyBatch(draft,args.edits);
  if (name === "calculate") return calculate(args.expressions);
  throw Error("Unknown Thinking tool");
}
