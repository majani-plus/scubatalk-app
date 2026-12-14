#!/bin/sh
# Runs PushFormat.swift and PushFormat.kt over format-cases.json (macOS; Swift from Xcode, Kotlin from the
# compiler Gradle has already cached; skipped with a note if it isn't there). Usage: plugins/push/test-format.sh
set -eu
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

cat >"$tmp/main.swift" <<'EOF'
import Foundation
let cases = try! JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))) as! [[String: Any]]
var failed = 0
for c in cases {
  let i = c["in"] as! [String: String], o = c["out"] as! [String: Any]
  let want = PushText(title: o["title"] as! String, body: o["body"] as! String, group: o["group"] as? String)
  let got = PushFormat.format(title: i["title"]!, body: i["body"]!)
  if got != want { failed += 1; print("swift FAIL \(c["note"]!)\n  got  \(got)\n  want \(want)") }
}
print("swift: \(cases.count - failed)/\(cases.count) pass")
exit(failed == 0 ? 0 : 1)
EOF
swiftc -o "$tmp/swift-test" "$here/PushFormat.swift" "$tmp/main.swift"
"$tmp/swift-test" "$here/format-cases.json"

jar() { find "$HOME/.gradle/caches/modules-2/files-2.1/$1" -name "$2-*.jar" ! -name '*-sources.jar' 2>/dev/null | sort -V | tail -1; }
kc=$(jar org.jetbrains.kotlin/kotlin-compiler-embeddable kotlin-compiler-embeddable)
if [ -z "$kc" ]; then echo "kotlin: skipped (no cached kotlin-compiler-embeddable; build Android once)"; exit 0; fi
v=$(basename "$kc" .jar | sed 's/kotlin-compiler-embeddable-//')
cp="$kc"
for dep in "org.jetbrains.kotlin/kotlin-stdlib/$v kotlin-stdlib" "org.jetbrains.kotlin/kotlin-script-runtime/$v kotlin-script-runtime" "org.jetbrains.kotlin/kotlin-reflect kotlin-reflect" \
  "org.jetbrains.kotlin/kotlin-daemon-embeddable/$v kotlin-daemon-embeddable" "org.jetbrains.intellij.deps/trove4j trove4j" \
  "org.jetbrains.kotlinx/kotlinx-coroutines-core-jvm kotlinx-coroutines-core-jvm" "org.jetbrains/annotations annotations"; do
  set -- $dep
  j=$(jar "$1" "$2")
  [ -n "$j" ] && cp="$cp:$j"
done
stdlib=$(jar "org.jetbrains.kotlin/kotlin-stdlib/$v" kotlin-stdlib)

# Cases as tab-separated lines (title, body, out title, out body, out group or "null").
bun -e 'for (const c of require(process.argv[1])) console.log([c.in.title, c.in.body, c.out.title, c.out.body, c.out.group ?? "null"].join("\t"))' \
  "$here/format-cases.json" >"$tmp/cases.tsv"
cat >"$tmp/Main.kt" <<'EOF'
import app.scubatalk.push.PushFormat
import app.scubatalk.push.PushText
import java.io.File
import kotlin.system.exitProcess

fun main(args: Array<String>) {
  val lines = File(args[0]).readLines().filter { it.isNotEmpty() }
  var failed = 0
  for (l in lines) {
    val f = l.split("\t")
    val want = PushText(f[2], f[3], f[4].takeIf { it != "null" })
    val got = PushFormat.format(f[0], f[1])
    if (got != want) { failed++; println("kotlin FAIL\n  got  $got\n  want $want") }
  }
  println("kotlin: ${lines.size - failed}/${lines.size} pass")
  exitProcess(if (failed == 0) 0 else 1)
}
EOF
java -cp "$cp" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler -no-stdlib -no-reflect -cp "$stdlib" -d "$tmp/kt" \
  "$here/PushFormat.kt" "$tmp/Main.kt" 2>&1 | grep -v '^warning' || true
java -cp "$tmp/kt:$stdlib" MainKt "$tmp/cases.tsv"
