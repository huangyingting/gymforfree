import { FAQ_ITEMS } from '@/data/muscles';

export function FaqSection() {
  return (
    <section id="faq">
      <div className="w fq">
        <h2>Questions</h2>
        <div id="fq">
          {FAQ_ITEMS.map(({ question, answer }, idx) => (
            <details key={question} open={idx === 0}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
