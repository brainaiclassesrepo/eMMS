import { compute, verifyAnswers } from "@/lib/ai/verify";
import { sanitizeSvg } from "@/lib/ai/sanitize";
console.log(compute("2*(12+8)"), compute("3/4 + 1/4"), compute("import('x')"), compute("5 × 3"));
const qs = [{ answer: "40 m", verify: { expression: "2*(12+8)", value: 40 } }, { answer: "35 cm", verify: { expression: "2*(10+8)", value: 35 } }] as any[];
console.log(verifyAnswers(qs), qs.map((q) => q.verified));
console.log(sanitizeSvg('<svg viewBox="0 0 10 10"><script>alert(1)</script><rect onclick="x()" width="5" height="5"/><foreignObject><div>hi</div></foreignObject></svg>'));
