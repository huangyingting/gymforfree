import { FIRST_DAY_STEPS } from '@/data/muscles';

export function FirstDaySection() {
  return (
    <section id="first">
      <div className="w">
        <h2>
          Your first day <em>at the gym</em>
        </h2>
        <p className="sub">
          What to bring, what to do first, and the few rules everyone follows.
        </p>
        <ol className="d1" id="d1">
          {FIRST_DAY_STEPS.map(({ title, detail }) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{detail}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
