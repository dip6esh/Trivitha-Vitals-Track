export default function Loading() {
  return (
    <div className="stack" aria-busy="true" aria-label="Loading">
      <div className="skel" style={{ width: 180, height: 34 }} />
      <div className="grid">
        <div className="skel" style={{ height: 120 }} />
        <div className="skel" style={{ height: 120 }} />
      </div>
    </div>
  );
}
