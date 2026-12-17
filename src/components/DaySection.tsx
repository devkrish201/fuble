import { Goo } from './Goo';
import { DAY_STOPS, articleFor, spokenRole } from '../data/roles';

export function DaySection() {
  return (
    <section className="day" id="day">
      <div className="say">
        <h2>He changes with your day.</h2>
        <p className="sub">
          Say you run a small bakery. This is how one Tuesday with him could go.
        </p>
      </div>

      {DAY_STOPS.map(({ stop, hour, role, ask, does, gets }) => {
        const spoken = spokenRole(role);
        return (
          <article key={stop} className="row" data-stop={stop}>
            <div className="room">
              <i className="wall" />
              <i className="spot" />
            </div>
            <div className="talk">
              <p className="said">
                <Goo dark most={40} />
                <span className="hidden">{hour}. You say: </span>
                {ask}
              </p>
              <h3>
                He turns into {articleFor(spoken)} {spoken}.
              </h3>
              <p>{does}</p>
              <p>
                <b>You get</b> {gets}
              </p>
            </div>
          </article>
        );
      })}
    </section>
  );
}
