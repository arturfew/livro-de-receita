export function RecipeGridSkeleton({ count = 6 }) {
  return (
    <div className="recipe-grid" aria-busy="true" aria-label="Carregando receitas">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="skeleton-card">
          <div className="skeleton skeleton-media" />
          <div className="skeleton-body">
            <div className="skeleton skeleton-line skeleton-short" />
            <div className="skeleton skeleton-title" />
            <div className="skeleton skeleton-line" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListRowsSkeleton({ count = 4 }) {
  return (
    <div className="list-stack" aria-busy="true" aria-label="Carregando itens">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="recipe-row recipe-row-skeleton">
          <div className="skeleton recipe-row-thumb" />
          <div className="recipe-row-main">
            <div className="skeleton skeleton-title" />
            <div className="skeleton skeleton-line skeleton-short" />
          </div>
          <div className="skeleton" style={{ width: 96, height: 34 }} />
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="form-stack" aria-busy="true" aria-label="Carregando conteúdo">
      <div className="skeleton" style={{ width: 240, height: 32 }} />
      <div className="skeleton" style={{ width: '100%', height: 180 }} />
      <div className="skeleton" style={{ width: '75%', height: 20 }} />
      <div className="skeleton" style={{ width: '55%', height: 20 }} />
    </div>
  );
}
