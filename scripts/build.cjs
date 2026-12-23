const path = require('node:path');
const ts = require(process.env.TYPESCRIPT_LIB || 'typescript');
const file = path.resolve(__dirname, '../tsconfig.json');
const read = ts.readConfigFile(file, ts.sys.readFile);
const config = ts.parseJsonConfigFileContent(read.config, ts.sys, path.dirname(file));
const program = ts.createProgram(config.fileNames, config.options);
const result = program.emit();
const errors = [
  read.error,
  ...config.errors,
  ...ts.getPreEmitDiagnostics(program),
  ...result.diagnostics,
].filter(Boolean);
if (errors.length) {
  console.error(
    ts.formatDiagnosticsWithColorAndContext(errors, {
      getCanonicalFileName: (s) => s,
      getCurrentDirectory: ts.sys.getCurrentDirectory,
      getNewLine: () => '\n',
    }),
  );
  process.exit(1);
}
console.log('Built dist/game.js');
