export const explanation = "Сэ́нтрик — бонус магазина.\n1 Сэ́нтрик = 1 ₽.";

export function RewardHint({value}:{value:string}) {
  return <button type="button" className="rewardAmount" data-reward-hint={explanation}
    aria-label={value+" · "+explanation}>
    {value}<span aria-hidden />
  </button>;
}
