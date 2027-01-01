// Loaded in a test CLI child only. No request can leave this process.
import assert from "node:assert/strict";
import { appendFileSync } from "node:fs";
import { testGM } from "../electron/test-gm.mjs";

let calls = 0;
globalThis.fetch = async (url,init) => {
  assert.equal(String(url),"https://api.openai.com/v1/responses");
  assert.equal(init.headers.Authorization,"Bearer offline-test-only");
  appendFileSync("calls.log","x");
  const {input} = JSON.parse(init.body);
  calls++;
  const output = item => Response.json({status:"completed",output:[item]});
  if (calls === 1) return output({type:"function_call",name:"calculate",call_id:"first",
    arguments:JSON.stringify({expressions:[{name:"two",rpn:[1,1,"add"]}]})});
  if (calls === 2) {
    assert.equal(input.at(-1).type,"function_call_output");
    const answer = await (await testGM(init.body)).json();
    const row = answer.output[0];
    const json = JSON.parse(row.content[0].text);
    json.edits = [{find:"absent",replace:"missing"}];
    row.content[0].text = JSON.stringify(json);
    return output(row);
  }
  if (calls === 3) assert.ok(JSON.parse(input.at(-1).content).correction);
  return testGM(init.body);
};
