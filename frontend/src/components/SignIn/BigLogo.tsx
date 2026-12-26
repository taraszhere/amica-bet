// The AmicaBet mark drawn large for the sign-in screen. Same shapes as LogoMark
// in components/Icons; the classes let signin.css slide the two circles together.
export function BigLogo() {
  return (
    <svg className="big-logo" width="80" height="56" viewBox="0 0 40 28" aria-hidden="true">
      <circle className="big-logo-left" cx="13" cy="14" r="11" fill="var(--coral)" />
      <circle className="big-logo-right" cx="27" cy="14" r="11" fill="var(--periwinkle)" />
      <path className="big-logo-overlap" d="M20 5.5a11 11 0 0 1 0 17a11 11 0 0 1 0-17z" fill="var(--ink)" />
    </svg>
  );
}
