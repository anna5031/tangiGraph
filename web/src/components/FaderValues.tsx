interface FaderValuesProps {
  title: string;
  values: number[];
}

function formatValue(value: number): string {
  return value.toFixed(2).replace(/\.?0+$/, "");
}

export function FaderValues({ title, values }: FaderValuesProps) {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>{title}</h2>
      </div>
      <div className="value-grid">
        {values.map((value, index) => (
          <div key={index} className="value-card">
            <span className="value-label">Fader {index + 1}</span>
            <span className="value-number">{formatValue(value)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
