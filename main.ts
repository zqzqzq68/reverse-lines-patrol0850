// Reverse the lines of a file, byte for byte.
//
// Only the LF byte (0x0A) ends a line. Every other byte -- CR, NUL,
// control characters, UTF-8 sequences, a leading BOM -- belongs to its
// line and is copied back exactly where it was. Working on the raw
// Buffer (never decoding to text) is what guarantees that: no decoder
// can drop a BOM, repair a sequence, or split a character.
//
// A trailing LF ends the last line; it does not start a further empty
// line. A last line without a trailing LF is still a line and gains
// one in the output. An empty input produces an empty output.
//
// Run modes:
//   node main.ts <input-file>   writes the reversed lines to stdout
//   node main.ts                reads the only file in /input/<id>.in
//                               and writes /output/<id>.out
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LF = 0x0a;

function reverseLines(data) {
  if (data.length === 0) {
    return Buffer.alloc(0);
  }

  // Record the start offset of every line. Scanning with indexOf keeps
  // this linear even at 1,000,000 lines; nothing is built per line.
  const starts = [0];
  let at = data.indexOf(LF);
  while (at !== -1) {
    if (at + 1 < data.length) {
      starts.push(at + 1);
    }
    at = data.indexOf(LF, at + 1);
  }

  // The output holds the same bytes as the input, plus one LF when the
  // input's last line had none: each output line is followed by an LF,
  // and the input already contains one LF per line except possibly the
  // last.
  const endsWithLf = data[data.length - 1] === LF;
  const out = Buffer.alloc(data.length + (endsWithLf ? 0 : 1));

  let pos = 0;
  for (let i = starts.length - 1; i >= 0; i--) {
    const start = starts[i];
    // A line runs until its LF, or to the end of the file for a last
    // line without one.
    let end;
    if (i + 1 < starts.length) {
      end = starts[i + 1] - 1;
    } else if (endsWithLf) {
      end = data.length - 1;
    } else {
      end = data.length;
    }
    data.copy(out, pos, start, end);
    pos += end - start;
    out[pos] = LF;
    pos += 1;
  }
  return out;
}

const argPath = process.argv[2];
if (argPath) {
  const result = reverseLines(readFileSync(argPath));
  process.stdout.write(result);
} else {
  // The grader mounts the case at /input and /output; the kit's local
  // process driver hands the same directories over as environment
  // variables instead, so honour those when they are set.
  const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  const names = readdirSync(inputDir).filter((name) => name.endsWith(".in"));
  if (names.length !== 1) {
    throw new Error("expected exactly one .in file in " + inputDir + ", found " + names.length);
  }
  const id = names[0].slice(0, -3);
  const result = reverseLines(readFileSync(join(inputDir, names[0])));
  writeFileSync(join(outputDir, id + ".out"), result);
}
