import { useState } from 'react';
import { Goo } from './Goo';
import { FAQ_ITEMS } from '../data/roles';

export function QuestionsSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section className="questions" id="questions" data-stop="questions">
      <h2>Fair questions.</h2>
      <div className="room">
        <i className="wall" />
        <i className="spot" />
      </div>
      <div className="answers">
        {FAQ_ITEMS.map(([question, answer], index) => {
          const isOpen = openIndex === index;
          return (
            <div key={question} className={isOpen ? 'answer on' : 'answer'}>
              <Goo most={34} />
              <h3>
                <button
                  type="button"
                  id={`q${index}`}
                  aria-expanded={isOpen}
                  aria-controls={`a${index}`}
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                >
                  {question}
                  <i />
                </button>
              </h3>
              <div id={`a${index}`} role="region" aria-labelledby={`q${index}`}>
                <div>
                  <p>{answer}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
