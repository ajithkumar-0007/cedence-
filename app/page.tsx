import Link from "next/link";
import { redirect } from "next/navigation";
import { CalorieCalculator } from "@/components/CalorieCalculator";
import { Brand, Icon } from "@/components/icons";
import { ProgressRing } from "@/components/Ring";
import { getCurrentUser } from "@/lib/auth";
import { getExercise } from "@/lib/exercises";

export default async function LandingPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.onboarded ? "/dashboard" : "/onboarding");

  const squat = getExercise("Barbell_Full_Squat");
  const heroWorkoutImage = squat?.images[0] ?? "/exercises/Barbell_Full_Squat/0.jpg";

  return (
    <div className="landing">
      <div className="container">
        <header className="landing-nav">
          <Brand />
          <nav className="landing-nav-links" aria-label="Main">
            <a href="#features">Features</a>
            <a href="#calculator">Calorie calculator</a>
            <a href="#privacy">Privacy</a>
          </nav>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <Link href="/signin" className="btn btn-ghost">Sign in</Link>
            <Link href="/signup" className="btn btn-primary">Get started</Link>
          </div>
        </header>

        <main>
          <section className="hero" aria-labelledby="hero-title">
            <div>
              <span className="eyebrow">
                <Icon name="sparkles" size={14} />
                Your daily fitness companion
              </span>
              <h1 id="hero-title" className="display hero-title">
                Train with intent.
                <br />
                Eat with <em>clarity.</em>
              </h1>
              <p className="hero-lead">
                Cadence brings your workouts, meals, water and weight into one calm place. Know your
                maintenance calories, hit your macros, and see the progress add up — day by day.
              </p>
              <div className="hero-cta">
                <Link href="/signup" className="btn btn-primary btn-lg">
                  Build your plan — free
                  <Icon name="arrowRight" size={18} />
                </Link>
                <a href="#calculator" className="btn btn-secondary btn-lg">Try the calculator</a>
              </div>
              <div className="hero-trust">
                <span><Icon name="shield" size={15} /> Private by design</span>
                <span><Icon name="circleCheck" size={15} /> 434 exercises with real photos</span>
                <span><Icon name="circleCheck" size={15} /> 1,091 foods, including 630 Indian dishes</span>
              </div>
            </div>

            <div className="hero-art" aria-label="Example Cadence daily summary">
              <div className="hero-card-main">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <div style={{ fontSize: 12, color: "var(--text-on-dark-muted)", letterSpacing: "0.08em", textTransform: "uppercase", fontWeight: 650 }}>
                      Today
                    </div>
                    <div style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 700, letterSpacing: "-0.03em", marginTop: 3 }}>
                      On track
                    </div>
                  </div>
                  <ProgressRing value={1480} max={2100} size={132} stroke={11} label="1,480 of 2,100 calories">
                    <div className="ring-value" style={{ fontSize: 30 }}>1,480</div>
                    <div className="ring-label" style={{ color: "var(--text-on-dark-muted)" }}>kcal eaten</div>
                  </ProgressRing>
                </div>
                <div className="hero-card-row">
                  <div className="hero-macro">
                    <b>96 g</b>
                    <span>Protein · target 130 g</span>
                  </div>
                  <div className="hero-macro">
                    <b>2.1 L</b>
                    <span>Water · target 2.5 L</span>
                  </div>
                </div>
              </div>

              <div className="hero-float hero-float-workout">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={heroWorkoutImage} alt="Barbell full squat exercise demonstration" width={214} height={134} />
                <div className="hero-float-title">Barbell Full Squat</div>
                <div className="hero-float-sub">Strength · 40 min · ~296 kcal</div>
              </div>

              <div className="hero-streak">
                <Icon name="flame" size={15} />
                7-day streak
              </div>

              <div className="hero-float hero-float-meal">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/generated/meal-bowl.jpg" alt="A grain bowl with salmon, quinoa and vegetables" width={56} height={56} />
                <div>
                  <div className="hero-float-title">Salmon grain bowl</div>
                  <div className="hero-float-sub">540 kcal · 34 g protein</div>
                </div>
              </div>
            </div>
          </section>

          <section className="stat-band" aria-label="Cadence in numbers">
            <div className="stat-band-item">
              <b>434</b>
              <span>exercises with step-by-step instructions and photos</span>
            </div>
            <div className="stat-band-item">
              <b>1,091</b>
              <span>foods from USDA and Indian nutrition datasets</span>
            </div>
            <div className="stat-band-item">
              <b>2,867</b>
              <span>household portions — cups, pieces, slices and more</span>
            </div>
            <div className="stat-band-item">
              <b>0</b>
              <span>trackers or ad scripts. Your log stays yours.</span>
            </div>
          </section>

          <section className="section" id="features" aria-labelledby="features-title">
            <div className="section-head">
              <div>
                <span className="eyebrow"><Icon name="leaf" size={14} /> Everything in one rhythm</span>
                <h2 id="features-title" className="display section-title" style={{ marginTop: 14 }}>
                  A full fitness toolkit, without the noise.
                </h2>
              </div>
              <p className="section-lead">
                Built around the things you actually do every day: move, eat, drink, rest and check in with
                the people who keep you honest.
              </p>
            </div>

            <div className="features-grid">
              <article className="feature span-7 dark">
                <div className="feature-icon"><Icon name="dumbbell" size={20} /></div>
                <h3>Exercise library</h3>
                <p>
                  Browse 434 strength, cardio and flexibility exercises, including 57 advanced movements. Filter by equipment, level or muscle,
                  see real photos, read numbered instructions and log a session with an estimated burn.
                </p>
                <Link href="/exercises" className="btn btn-accent" style={{ width: "fit-content" }}>
                  Browse the library <Icon name="arrowRight" size={16} />
                </Link>
              </article>

              <article className="feature span-5 lime">
                <div className="feature-icon"><Icon name="camera" size={20} /></div>
                <h3>Meal photo analysis</h3>
                <p>
                  Snap your plate, get a structured draft of dishes and portions, then confirm or adjust
                  amounts against our food database before saving.
                </p>
              </article>

              <article className="feature span-4">
                <div className="feature-icon"><Icon name="utensils" size={20} /></div>
                <h3>Calorie &amp; macro targets</h3>
                <p>
                  A maintenance-calorie estimate from the Mifflin-St Jeor equation, adjusted for your goal,
                  activity level and pace — with four macro presets.
                </p>
              </article>

              <article className="feature span-4">
                <div className="feature-icon"><Icon name="droplet" size={20} /></div>
                <h3>Water, weight &amp; workouts</h3>
                <p>
                  One-tap water logs, weigh-ins with a trend line, and a workout log that estimates energy
                  spent from MET values or heart rate.
                </p>
              </article>

              <article className="feature span-4">
                <div className="feature-icon"><Icon name="chart" size={20} /></div>
                <h3>Progress &amp; coaching notes</h3>
                <p>
                  Seven, thirty and ninety-day views of calories, protein, workouts and weight, with plain
                  language observations drawn from your own numbers.
                </p>
              </article>

              <article className="feature span-6">
                <div className="feature-icon"><Icon name="users" size={20} /></div>
                <h3>Friends &amp; challenges</h3>
                <p>
                  Send friend requests, share updates on a private feed, join seven or fourteen-day
                  challenges and climb the leaderboard — only if you opt in.
                </p>
              </article>

              <article className="feature span-6">
                <div className="feature-icon"><Icon name="watch" size={20} /></div>
                <h3>Wearable &amp; health import</h3>
                <p>
                  Import steps, active energy, resting heart rate, sleep and weight from Apple Health XML or
                  Fitbit, Garmin, Google Fit and Withings CSV exports. Duplicates are skipped automatically.
                </p>
              </article>
            </div>
          </section>

          <section className="section" aria-labelledby="meals-title">
            <div className="split">
              <div className="meal-visual">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/generated/meal-bowl.jpg"
                  alt="An overhead view of a grain bowl with salmon, quinoa, sweet potato, avocado and greens"
                  width={1110}
                  height={832}
                />
                <div className="meal-visual-card top">
                  <b>540</b>
                  <span>kcal estimated per serving</span>
                </div>
                <div className="meal-visual-card bottom">
                  <div className="feature-icon" style={{ width: 36, height: 36, marginBottom: 0, background: "var(--lime)" }}>
                    <Icon name="sparkles" size={17} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 650, fontSize: 13.5 }}>Draft ready to review</div>
                    <span>Adjust portions, then save</span>
                  </div>
                </div>
              </div>

              <div>
                <span className="eyebrow"><Icon name="camera" size={14} /> Meal logging</span>
                <h2 id="meals-title" className="display section-title" style={{ marginTop: 14 }}>
                  From plate to numbers in three steps.
                </h2>
                <div className="steps-3">
                  <div className="step-row">
                    <span className="step-num">01</span>
                    <div>
                      <h4>Add a photo</h4>
                      <p>Take a picture or choose one from your device. Images are compressed in your browser and stored privately with your log.</p>
                    </div>
                  </div>
                  <div className="step-row">
                    <span className="step-num">02</span>
                    <div>
                      <h4>Review the estimate</h4>
                      <p>Cadence reads the photo automatically, drafts dish names and portions, and matches them to the food database. Nothing is saved until you confirm.</p>
                    </div>
                  </div>
                  <div className="step-row">
                    <span className="step-num">03</span>
                    <div>
                      <h4>Fine-tune and save</h4>
                      <p>Search 1,091 foods (630 Indian dishes and snacks) with 2,867 portions, enter grams by hand, choose how it was cooked, and watch calories and macros update live.</p>
                    </div>
                  </div>
                </div>
                <p className="hint" style={{ marginTop: 18 }}>
                  Photo analysis runs automatically on upload with the server&apos;s bundled vision model. You can
                  still review or adjust every food and portion in the manual builder before saving.
                </p>
              </div>
            </div>
          </section>

          <section className="calc-section" id="calculator" aria-labelledby="calc-title">
            <div className="section-head" style={{ marginBottom: 24 }}>
              <div>
                <span className="eyebrow" style={{ background: "rgba(255,255,255,0.08)", borderColor: "rgba(255,255,255,0.18)", color: "var(--text-on-dark)" }}>
                  <Icon name="flame" size={14} />
                  Free tool
                </span>
                <h2 id="calc-title" className="display section-title" style={{ marginTop: 14, color: "var(--text-on-dark)" }}>
                  Find your maintenance calories.
                </h2>
              </div>
              <p className="section-lead" style={{ color: "var(--text-on-dark-muted)" }}>
                Estimates your basal metabolic rate, daily energy needs and a target for your goal. No account
                needed to try it.
              </p>
            </div>
            <CalorieCalculator />
          </section>

          <section className="section" id="privacy" aria-labelledby="privacy-title">
            <div className="split">
              <div>
                <span className="eyebrow"><Icon name="shield" size={14} /> Privacy</span>
                <h2 id="privacy-title" className="display section-title" style={{ marginTop: 14 }}>
                  Your health data is not a product.
                </h2>
                <p className="section-lead" style={{ marginTop: 16 }}>
                  Cadence runs on your own server with a local SQLite database. There are no analytics scripts,
                  no ad networks and no third-party cookies. You decide what friends can see, and you can take
                  your data or delete it at any time.
                </p>
              </div>
              <div className="grid-2" style={{ display: "grid", gap: 12 }}>
                <div className="card">
                  <div className="feature-icon" style={{ marginBottom: 14 }}><Icon name="lock" size={20} /></div>
                  <h3 style={{ fontSize: 17 }}>Private by default</h3>
                  <p className="muted" style={{ fontSize: 13.5, marginTop: 6 }}>
                    Meal photos are served only to you. Weight is hidden from friends unless you switch sharing on.
                  </p>
                </div>
                <div className="card">
                  <div className="feature-icon" style={{ marginBottom: 14 }}><Icon name="userPlus" size={20} /></div>
                  <h3 style={{ fontSize: 17 }}>Opt-in social</h3>
                  <p className="muted" style={{ fontSize: 13.5, marginTop: 6 }}>
                    Discoverability, workout sharing, weight sharing and leaderboards each have their own toggle.
                  </p>
                </div>
                <div className="card">
                  <div className="feature-icon" style={{ marginBottom: 14 }}><Icon name="download" size={20} /></div>
                  <h3 style={{ fontSize: 17 }}>Export anytime</h3>
                  <p className="muted" style={{ fontSize: 13.5, marginTop: 6 }}>
                    Download a complete JSON copy of your profile, meals, workouts, water, weight and health imports.
                  </p>
                </div>
                <div className="card">
                  <div className="feature-icon" style={{ marginBottom: 14 }}><Icon name="trash" size={20} /></div>
                  <h3 style={{ fontSize: 17 }}>Real deletion</h3>
                  <p className="muted" style={{ fontSize: 13.5, marginTop: 6 }}>
                    Deleting your account removes your records and uploaded photos from the database.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="cta-band" aria-labelledby="cta-title">
            <div>
              <h2 id="cta-title" className="display">Start with today&apos;s numbers.</h2>
              <p>Set up your profile in about two minutes. Your calorie target, macros and water goal are calculated instantly.</p>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href="/signup" className="btn btn-accent btn-lg">
                Create your account <Icon name="arrowRight" size={18} />
              </Link>
              <Link href="/signin" className="btn btn-lg" style={{ background: "rgba(255,255,255,0.1)", color: "var(--text-on-dark)" }}>
                I have an account
              </Link>
            </div>
          </section>
        </main>

        <footer className="landing-footer">
          <div>
            <strong>Cadence</strong> — a self-hosted fitness companion. Estimates are educational, not medical advice.
          </div>
          <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
            <a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noreferrer">Exercise data: free-exercise-db</a>
            <a href="https://github.com/DavidArthur2/food-nutrition-dataset" target="_blank" rel="noreferrer">Nutrition data: USDA FoodData Central</a>
            <a href="https://huggingface.co/datasets/thebarbellcrew/indian-food-nutrition-5k" target="_blank" rel="noreferrer">Indian foods: Indian Food Nutrition 5k</a>
            <a href="https://getkatori.com/data" target="_blank" rel="noreferrer">Indian dishes: Katori</a>
          </div>
        </footer>
      </div>
    </div>
  );
}
