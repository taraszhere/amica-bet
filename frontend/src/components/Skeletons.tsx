// Placeholders in the same shape as the real content, so nothing jumps when data arrives.
export function CardSkeleton() {
  return (
    <div className="card skeleton-card" aria-hidden="true">
      <div className="row"><span className="sk sk-circle" style={{ width: 34, height: 34 }} /><span className="sk" style={{ width: 120, height: 14 }} /></div>
      <span className="sk" style={{ width: "88%", height: 20 }} />
      <span className="sk" style={{ width: "60%", height: 20 }} />
      <span className="sk" style={{ width: 150, height: 28, borderRadius: 999 }} />
      <div className="row"><span className="sk" style={{ flex: 1, height: 46 }} /><span className="sk" style={{ flex: 1, height: 46 }} /></div>
    </div>
  );
}

export function FriendSkeleton() {
  return (
    <span className="friend" aria-hidden="true">
      <span className="sk sk-circle" style={{ width: 63, height: 63 }} />
      <span className="sk" style={{ width: 44, height: 16 }} />
    </span>
  );
}
