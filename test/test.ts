import * as fs from "fs";
import * as vm from "node:vm";
import { Buffer } from "node:buffer";

export { runTestsForCodec };

function loadCodec(path: string): any {
  const code = fs.readFileSync(path, "utf8");
  const sandbox: any = { Buffer, console };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: path });
  return sandbox;
}

function deepEqual(a: any, b: any): boolean {
  const sortKeys = (_: string, value: any) =>
    value !== null && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((key) => [key, value[key]]),
        )
      : value;
  return JSON.stringify(a, sortKeys) === JSON.stringify(b, sortKeys);
}

async function runTestsForCodec(path: string): Promise<{
  decode_tests: { passing: number; total: number };
  encode_tests: { passing: number; total: number };
}> {
  let result = { decode_tests: { passing: 0, total: 0 }, encode_tests: { passing: 0, total: 0 } };

  let decode_path_arr = path.split("/");
  decode_path_arr[decode_path_arr.length - 1] =
    `test_decode_${decode_path_arr[decode_path_arr.length - 1]}on`;
  let decode_path_str = decode_path_arr.join("/");

  let encode_path_arr = path.split("/");
  encode_path_arr[encode_path_arr.length - 1] =
    `test_encode_${encode_path_arr[encode_path_arr.length - 1]}on`;
  let encode_path_str = encode_path_arr.join("/");

  let decode_tests_result: { passing: number; total: number } = { passing: 0, total: 0 };
  let decode_tests: any[];
  try {
    decode_tests = JSON.parse(fs.readFileSync(decode_path_str).toString());
    decode_tests_result.total = decode_tests.length;
  } catch {
    decode_tests = [];
  }

  let encode_tests_result: { passing: number; total: number } = { passing: 0, total: 0 };
  let encode_tests: any[];
  try {
    encode_tests = JSON.parse(fs.readFileSync(encode_path_str).toString());
    // console.log(encode_tests);
    encode_tests_result.total = encode_tests.length;
  } catch {
    encode_tests = [];
  }

  if (decode_tests.length == 0 && encode_tests.length == 0) {
    return { decode_tests: { passing: 0, total: 0 }, encode_tests: { passing: 0, total: 0 } };
  }

  const mod = loadCodec(path);

  for (const test of decode_tests) {
    let output = mod.decodeUplink(test.input);
    if (deepEqual(output, test.expected)) {
      decode_tests_result.passing++;
    } else {
      console.log(
        `Decode test for ${path} failed.\nGot\n${JSON.stringify(output)}\n\nExpected:\n${JSON.stringify(test.expected)}`,
      );
    }
  }
  for (const test of encode_tests) {
    let output = mod.encodeDownlink(test.input);
    if (deepEqual(output, test.expected)) {
      encode_tests_result.passing++;
    } else {
      console.log(
        `Encode test for ${path} failed.\nGot\n${JSON.stringify(output)}\n\nExpected:\n${JSON.stringify(test.expected)}`,
      );
    }
  }
  result.decode_tests = decode_tests_result;
  result.encode_tests = encode_tests_result;
  return result;
}
