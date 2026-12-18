export default function Pane({
  children,
  as: Component = 'div',
  hoverLift = false,
  className = '',
  style,
  ...props
}) {
  const liftClass = hoverLift
    ? 'transition-[border-color,transform,box-shadow] duration-200 hover:border-line-strong hover:-translate-y-0.5'
    : 'transition-colors duration-200';

  return (
    <Component
      className={`rounded-xl border border-line bg-surface pane-sheen shadow-(--shadow-pane) ${liftClass} ${className}`}
      style={style}
      {...props}
    >
      {children}
    </Component>
  );
}
