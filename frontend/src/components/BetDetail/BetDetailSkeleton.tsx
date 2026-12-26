// Placeholder in the shape of the bet page, so nothing jumps when the bet arrives.
export function BetDetailSkeleton() {
  return (
    <div className="bd-layout" aria-hidden="true">
      <div className="bd-main">
        <section className="card bd-hero">
          <span className="sk" style={{ width: 170, height: 18 }} />
          <span className="sk" style={{ width: "92%", height: 24 }} />
          <span className="sk" style={{ width: "64%", height: 24 }} />
          <span className="sk" style={{ width: "100%", height: 14 }} />
          <span className="sk" style={{ width: "80%", height: 14 }} />
          <div className="bd-faceoff">
            <span className="bd-side"><span className="sk sk-circle" style={{ width: 64, height: 64 }} /><span className="sk" style={{ width: 70, height: 14 }} /></span>
            <span className="bd-pool"><span className="sk" style={{ width: 48, height: 34 }} /></span>
            <span className="bd-side"><span className="sk sk-circle" style={{ width: 64, height: 64 }} /><span className="sk" style={{ width: 70, height: 14 }} /></span>
          </div>
          <div className="row"><span className="sk" style={{ flex: 1, height: 46 }} /><span className="sk" style={{ flex: 1, height: 46 }} /></div>
        </section>
      </div>
      <section className="card bd-history">
        <span className="sk" style={{ width: 130, height: 20 }} />
        {[0, 1, 2].map((i) => (
          <div className="row" key={i}><span className="sk sk-circle" style={{ width: 22, height: 22 }} /><span className="sk" style={{ width: "70%", height: 14 }} /></div>
        ))}
      </section>
    </div>
  );
}
