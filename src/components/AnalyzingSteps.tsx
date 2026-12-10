import { useEffect, useState } from "react";

const STEP_MS = 800;

/** 결과를 보여주기 전에 무엇을 하는지 차례로 알려 준다. */
export function AnalyzingSteps({ steps }: { steps: string[] }) {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setCurrent((step) => Math.min(step + 1, steps.length - 1)), STEP_MS);
    return () => clearInterval(timer);
  }, [steps.length]);

  return (
    <div role="status" style={{ marginTop: "14px", padding: "16px 18px", background: "#eff6ff", border: "1px solid #dbeafe", borderRadius: "12px" }}>
      <div style={{ height: "6px", background: "#dbeafe", borderRadius: "999px", overflow: "hidden", marginBottom: "12px" }}>
        <div style={{ height: "100%", width: `${((current + 1) / steps.length) * 100}%`, background: "#2563eb", transition: `width ${STEP_MS}ms ease` }} />
      </div>
      {steps.map((step, index) => (
        <div key={step} style={{ fontSize: "0.88em", color: index <= current ? "#1e3a8a" : "#9ca3af", fontWeight: index === current ? 700 : 400, lineHeight: 1.8 }}>
          {index < current ? "✓" : index === current ? "●" : "○"} {step}
        </div>
      ))}
    </div>
  );
}

/** 단계가 모두 보일 만큼 기다린다. */
export const stepsDuration = (count: number) => new Promise((resolve) => setTimeout(resolve, count * STEP_MS));
