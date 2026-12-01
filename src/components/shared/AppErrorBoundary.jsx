import React from 'react';

export default class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Erreur de montage Bordero:', error, info);
  }

  reload = () => window.location.reload();
  goHome = () => { window.location.href = '/'; };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <main className="bordero-error-page">
        <div className="bordero-error-sheet">
          <div className="bordero-error-tear" aria-hidden="true" />
          <p className="bordero-heading-section">Bordero</p>
          <div className="bordero-error-stamp" aria-hidden="true">
            <span className="bordero-error-code">!</span>
          </div>
          <h1 className="bordero-error-title">La page n’a pas pu s’ouvrir.</h1>
          <div className="bordero-wait-rule" aria-hidden="true">✦</div>
          <p className="bordero-error-copy">
            Une erreur a interrompu l’affichage du carnet. Rechargez la page ou revenez à l’accueil Bordero.
          </p>
          <div className="bordero-error-actions">
            <button type="button" onClick={this.reload} className="bordero-action-primary px-6 py-3 text-[11px]">
              Recharger
            </button>
            <button type="button" onClick={this.goHome} className="bordero-action-secondary px-6 py-3 text-[11px]">
              Retour à l’accueil
            </button>
          </div>
          <p className="bordero-error-foot">Erreur d’affichage · écran sécurisé</p>
        </div>
      </main>
    );
  }
}