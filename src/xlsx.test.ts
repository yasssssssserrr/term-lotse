import { readWorkbook } from "./xlsx.ts";
import { zip } from "./zip.fixture.ts";

const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const book = (sheet: string) => zip({
  "xl/workbook.xml": `<workbook ${NS}><sheets><sheet name="Leer" sheetId="1" r:id="rId1"/><sheet name="AE" sheetId="2" r:id="rId2"/></sheets></workbook>`,
  "xl/_rels/workbook.xml.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml"/></Relationships>`,
  "xl/sharedStrings.xml": `<sst ${NS}><si><t>AETERM</t></si><si><r><t>Übel</t></r><r><t>keit</t></r><rPh><t>x</t></rPh></si></sst>`,
  "xl/worksheets/sheet1.xml": `<worksheet ${NS}><sheetData/></worksheet>`,
  "xl/worksheets/sheet2.xml": `<worksheet ${NS}><sheetData>${sheet}</sheetData></worksheet>`,
});

test("reads shared, inline, rich and calculated texts with real row numbers", async () => {
  const { sheets } = await readWorkbook(book(`
    <row r="2"><c r="A2" t="inlineStr"><is><t>ID</t></is></c><c r="B2" t="s"><v>0</v></c><c r="C2" t="inlineStr"><is><t>Tag</t></is></c></row>
    <row r="3"><c r="A3"><v>7</v></c><c r="B3" t="s"><v>1</v></c><c r="Z3"><v>9</v></c></row>
    <row r="4"/>
    <row r="6"><c r="B6" t="str"><f>A1</f><v>Migräne</v></c><c r="C6" t="e"><v>#N/A</v></c></row>`));
  expect(sheets.map((s) => s.name)).toEqual(["Leer", "AE"]);
  await expect(sheets[0]!.read()).rejects.toThrow("empty");
  expect(await sheets[1]!.read()).toEqual({
    header: ["ID", "AETERM", "Tag"],
    rows: [{ line: 3, values: ["7", "Übelkeit", ""] }, { line: 6, values: ["", "Migräne", ""] }],
    skipped: [],
  });
});

test("skips a title above the table and does not invent texts", async () => {
  const { sheets } = await readWorkbook(book(`
    <row r="1"><c r="A1" t="inlineStr"><is><t>Studie X</t></is></c></row>
    <row r="3"><c r="A3" t="inlineStr"><is><t>ID</t></is></c><c r="B3" t="s"><v>0</v></c></row>
    <row r="4"><c r="A4"><v>7</v></c><c r="B4" t="s"/></row>`));
  expect(await sheets[1]!.read()).toEqual({ header: ["ID", "AETERM"], rows: [{ line: 4, values: ["7", ""] }], skipped: [] });
});

test("names old, encrypted and damaged files", async () => {
  await expect(readWorkbook(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0]))).rejects.toThrow("xls");
  await expect(readWorkbook(new Uint8Array([0x50, 0x4b]))).rejects.toThrow("xlsx");
  await expect(readWorkbook(zip({ "a.txt": "x" }))).rejects.toThrow("xlsx");
});
