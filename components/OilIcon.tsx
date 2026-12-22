const drawings = {
  description: (
    <>
      <path fill="#71516a" d="M3 11l20 6 22-6v26l-21 7-21-7Z"/>
      <path fill="#302637" d="M24 18l21-7v26l-21 7Z"/>
      <path fill="#edaa82" d="M6 5q11 0 18 7v27q-7-7-18-7Z"/>
      <path fill="#be5938" d="M42 5q-11 0-18 7v27q7-7 18-7Z"/>
      <path fill="none" stroke="#fff4e8" strokeWidth="2" d="M10 13l10 4m-10 3 10 4m8-7 10-4m-10 11 10-4"/>
    </>
  ),
  impression: (
    <>
      <path fill="#302637" d="M12 16h33v21h-6v8l-11-8H12Z"/>
      <path fill="#71516a" d="M12 16h33L28 37H12Z"/>
      <path fill="#be5938" d="M2 5h35v23H19L8 37v-9H2Z"/>
      <path fill="#edaa82" d="M2 5h35L2 28Z"/>
      {[10, 19, 28].map(x => <circle key={x} cx={x} cy="16" r="2.4" fill="white"/>)}
    </>
  ),
  ratings: (
    <>
      <path fill="#eda77b" d="M24 1l7 14 16 3-11 11 2 16-14-8-14 8 2-16L1 18l16-3Z"/>
      <path fill="#be5938" d="M24 1v23l7-9Zm23 17-23 6 12 5ZM24 37V24L10 45ZM1 18l23 6-7-9Z"/>
      <path fill="#71516a" d="M12 29l12-5-14 21Zm12-5 12 5 2 16Z"/>
      <path fill="#302637" d="M24 24v13l14 8Z"/>
    </>
  ),
  blends: (
    <>
      <path fill="#71516a" d="M15 4Q2 21 2 28a13 13 0 0026 0Q28 21 15 4Z"/>
      <path fill="#302637" d="M15 4v37a13 13 0 0013-13Q28 21 15 4Z"/>
      <path fill="#edaa82" stroke="white" strokeWidth="2" d="M32 6Q18 24 18 31a14 14 0 0028 0Q46 24 32 6Z"/>
      <path fill="#be5938" d="M32 8v36a13 13 0 0013-13Q45 25 32 8Z"/>
      <path fill="#914028" d="M32 44l13-13-13 4Z"/>
    </>
  ),
  doses: (
    <>
      <path fill="#f3cfb2" d="M17 7h14v11l13 22-3 4H7l-3-4 13-22Z"/>
      <path fill="#edaa82" d="M24 7h7v11l13 22-3 4H24Z"/>
      <path fill="#d87950" d="M17 25h14l9 15H8Z"/>
      <path fill="#914028" d="M31 25l9 15H19Z"/>
      <path fill="#71516a" d="M13 3h22v6H13Z"/>
      <path fill="#302637" d="M24 3h11v6H24Z"/>
      <path stroke="white" strokeWidth="2" d="M17 30h6m-9 5h7"/>
    </>
  ),
  flask: (
    <>
      <path fill="#d2bccf" d="M17 4h14v11a16 16 0 1 1-14 0Z"/>
      <path fill="#71516a" d="M24 4h7v11a16 16 0 0 1-7 30Z"/>
      <path fill="#edaa82" d="M11 26q6-5 13-1t13 0a13.6 13.6 0 1 1-26 1Z"/>
      <path fill="#be5938" d="M24 25q7 4 13 0A13.6 13.6 0 0 1 24 42Z"/>
      <rect x="14" y="2" width="20" height="5" rx="2" fill="#302637"/>
      <path d="M15 30q0 5 5 7" fill="none" stroke="#fff4e8" strokeWidth="3" strokeLinecap="round"/>
      <circle cx="27" cy="21" r="2" fill="white"/>
    </>
  ),
  basket: (
    <>
      <path d="M10 21L19 5m19 16L29 5" stroke="#71516a" strokeWidth="4" strokeLinecap="round"/>
      <path fill="#edaa82" d="M3 19h42l-6 24H9Z"/>
      <path fill="#be5938" d="M45 19l-6 24H9Z"/>
      <path fill="#302637" d="M1 16h46v6H1Z"/>
      <path stroke="white" strokeWidth="3" d="M15 27l2 11m7-11v11m9-11-2 11"/>
    </>
  ),
  documents: (
    <>
      <path fill="#302637" d="M5 10h26v35H5Z"/>
      <path fill="#71516a" d="M9 6h27v35H9Z"/>
      <path fill="#edaa82" d="M14 2h17l11 11v24H14Z"/>
      <path fill="#be5938" d="M14 37l28-24v24Z"/>
      <path fill="#914028" d="M31 2v11h11Z"/>
      <path stroke="white" strokeWidth="2" d="M19 18h17m-17 6h17m-17 6h10"/>
    </>
  ),
};

export function OilIcon({ name }: { name: keyof typeof drawings }) {
  return <svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true">{drawings[name]}</svg>;
}
