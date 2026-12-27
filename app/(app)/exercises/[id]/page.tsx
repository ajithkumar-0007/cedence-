import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExerciseGallery } from "@/components/ExerciseGallery";
import { ExerciseLogPanel } from "@/components/ExerciseLogPanel";
import { Icon } from "@/components/icons";
import { getCurrentUser } from "@/lib/auth";
import { todayStr } from "@/lib/dates";
import { CATEGORY_LABELS, getExercise, getExercises, type Exercise } from "@/lib/exercises";
import { estimateBurn } from "@/lib/health";
import { getLatestWeight } from "@/lib/queries";

export function generateStaticParams() {
  return getExercises().map((e) => ({ id: e.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const ex = getExercise(id);
  return { title: ex ? `${ex.name} — how to do it` : "Exercise" };
}

function ExerciseCard({ ex }: { ex: Exercise }) {
  return (
    <Link href={`/exercises/${encodeURIComponent(ex.id)}`} className="ex-card">
      <div className="ex-media">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ex.images[0]} alt={`${ex.name} demonstration`} width={750} height={500} loading="lazy" />
      </div>
      <div className="ex-body">
        <div className="ex-name">{ex.name}</div>
        <div className="ex-meta">
          {CATEGORY_LABELS[ex.category]} · {ex.level}
        </div>
      </div>
    </Link>
  );
}

export default async function ExerciseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ex = getExercise(id);
  if (!ex) notFound();
  const user = await getCurrentUser();
  const weight = user ? (await getLatestWeight(user.id)) ?? user.weight_kg : null;
  const weightForBurn = weight ?? 70;
  const burn10 = estimateBurn(ex.met, weightForBurn, 10);
  const burn20 = estimateBurn(ex.met, weightForBurn, 20);
  const burn30 = estimateBurn(ex.met, weightForBurn, 30);
  const category = CATEGORY_LABELS[ex.category];
  const description = `${ex.name} is a ${ex.level.toLowerCase()} ${category.toLowerCase()} exercise that works your ${ex.primaryMuscles.join(" and ").toLowerCase()}${
    ex.secondaryMuscles.length ? `, with help from your ${ex.secondaryMuscles.join(" and ").toLowerCase()}` : ""
  }. It is performed ${ex.equipment === "Bodyweight" ? "with just your body weight" : `with ${ex.equipment.toLowerCase()} equipment`}.`;
  const related = getExercises()
    .filter((o) => o.id !== ex.id && (o.primaryMuscles.some((m) => ex.primaryMuscles.includes(m)) || (o.category === ex.category && o.equipment === ex.equipment)))
    .slice(0, 3);

  return (
    <div className="page">
      <div style={{ marginBottom: 18 }}>
        <Link href="/exercises" className="btn btn-ghost btn-sm">
          <Icon name="arrowLeft" size={16} />
          Exercise library
        </Link>
      </div>

      <div className="ex-detail">
        <ExerciseGallery images={ex.images} name={ex.name} />

        <div className="stack">
          <div>
            <div className="row wrap" style={{ gap: 8, marginBottom: 12 }}>
              <span className="badge badge-orange">{category}</span>
              <span className="badge badge-outline">{ex.level}</span>
              <span className="badge badge-outline">{ex.equipment}</span>
            </div>
            <h1 className="page-title" style={{ fontSize: "clamp(32px, 4.2vw, 46px)" }}>
              {ex.name}
            </h1>
            <p className="page-sub" style={{ marginTop: 12 }}>{description}</p>
          </div>

          <div className="card card-soft" style={{ background: "var(--lime-soft)", borderColor: "rgba(154,186,45,.3)" }}>
            <div className="row-between wrap">
              <div>
                <div className="card-label" style={{ color: "#4d5e14" }}>Estimated energy cost</div>
                <div className="strong mt-1">≈ {burn10} kcal / 10 min · {burn20} kcal / 20 min · {burn30} kcal / 30 min</div>
              </div>
              <span className="tiny muted">{weight ? `At your logged weight (${weightForBurn} kg), moderate intensity` : "At a 70 kg reference weight, moderate intensity — add your weight in Settings to personalize"}</span>
            </div>
          </div>

          <section className="card">
            <h2 className="card-title" style={{ marginBottom: 14 }}>How to do it</h2>
            <ol className="steps-list">
              {ex.instructions.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </section>

          <section>
            <h2 className="card-title" style={{ marginBottom: 12 }}>Quick facts</h2>
            <dl className="ex-facts">
              <div className="ex-fact"><dt>Type</dt><dd>{category}</dd></div>
              <div className="ex-fact"><dt>Difficulty</dt><dd>{ex.level}</dd></div>
              <div className="ex-fact"><dt>Equipment</dt><dd>{ex.equipment}</dd></div>
              <div className="ex-fact"><dt>Mechanic</dt><dd>{ex.mechanic ? ex.mechanic[0].toUpperCase() + ex.mechanic.slice(1) : "—"}</dd></div>
              <div className="ex-fact"><dt>Force</dt><dd>{ex.force ? ex.force[0].toUpperCase() + ex.force.slice(1) : "—"}</dd></div>
              <div className="ex-fact"><dt>MET (moderate)</dt><dd>{ex.met}</dd></div>
            </dl>
          </section>

          <section>
            <h2 className="card-title" style={{ marginBottom: 10 }}>Muscles worked</h2>
            <div className="stack-sm">
              <div className="row wrap" style={{ gap: 8 }}>
                <span className="card-label">Primary</span>
                <div className="muscle-tags">
                  {ex.primaryMuscles.map((m) => (
                    <span key={m} className="badge badge-lime">{m}</span>
                  ))}
                </div>
              </div>
              {ex.secondaryMuscles.length ? (
                <div className="row wrap" style={{ gap: 8 }}>
                  <span className="card-label">Secondary</span>
                  <div className="muscle-tags">
                    {ex.secondaryMuscles.map((m) => (
                      <span key={m} className="badge">{m}</span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </section>

          {user ? <ExerciseLogPanel exercise={{ id: ex.id, name: ex.name, met: ex.met }} weightKg={weight} today={todayStr()} /> : null}

          <a href={ex.videoSearch} target="_blank" rel="noopener noreferrer" className="btn btn-soft">
            <Icon name="video" size={18} />
            Watch instructional videos on YouTube
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <p className="tiny muted">
            Exercise details and photos from the public-domain free-exercise-db dataset. Burn estimates use MET values and the formula kcal = MET × 3.5 × weight (kg) ÷ 200 × minutes.
          </p>
        </div>
      </div>

      {related.length ? (
        <section className="mt-5" style={{ marginTop: 52 }}>
          <div className="row-between" style={{ marginBottom: 16 }}>
            <h2 className="card-title" style={{ fontSize: 26 }}>Related exercises</h2>
            <Link href="/exercises" className="link small">See all 434</Link>
          </div>
          <div className="related-grid">
            {related.map((r) => (
              <ExerciseCard key={r.id} ex={r} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
