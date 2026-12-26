// The problem, told through one name. The last paragraph is a slot for the
// team's own story; it is marked so nobody ships the placeholder by mistake.

const WRONG = ["Gyaneshwar", "Dyaneshwar", "Nyaneshwar", "Dhyaneshwar"];

export default function StorySection({ story }: { story?: string }) {
  return (
    <section className="pm-story" aria-labelledby="pm-story-title">
      <div className="pm-story-names" aria-hidden="true">
        {WRONG.map((name) => (
          <s key={name}>{name}</s>
        ))}
        <strong>
          Dnyaneshwar <span lang="mr">ज्ञानेश्वर</span>
        </strong>
      </div>
      <div className="pm-story-text">
        <h2 id="pm-story-title">Four badges, four spellings, none of them his</h2>
        {/* The names beside this are decoration for sighted readers; this
            says the same thing for a screen reader. */}
        <p className="pm-sr-only">
          The badges read {WRONG.slice(0, -1).join(", ")} and {WRONG[WRONG.length - 1]}. His name
          is Dnyaneshwar, <span lang="mr">ज्ञानेश्वर</span>.
        </p>
        <p>
          At most college events a volunteer types names from a form, or from what they think they
          heard. The badge comes back in English only, spelled the way the typist guessed, and the
          host reads it out wrong on stage.
        </p>
        <p>
          It is a small thing until it is your name. And a printed badge proves nothing: nobody at
          the door can tell whether it was issued or photocopied.
        </p>
        {story ? (
          <p>{story}</p>
        ) : (
          <p className="pm-placeholder" data-placeholder="team-story">
            Our own story goes here: two lines from the team about the badge that got it wrong.
          </p>
        )}
      </div>
    </section>
  );
}
