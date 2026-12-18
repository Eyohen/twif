import { Component } from 'react';

// Without this, any error while drawing the screen leaves a blank white page.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error('twif OMS screen failed:', error, info?.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" style={{ maxWidth: 420, margin: '15vh auto', padding: 24, textAlign: 'center', fontFamily: 'system-ui, sans-serif', color: '#1a1611' }}>
        <h1 style={{ fontSize: 20 }}>Something went wrong on this screen</h1>
        <p style={{ color: '#5a4e42' }}>Reload to carry on. An order sheet you were filling in is kept on this device.</p>
        <button type="button" onClick={() => window.location.reload()} style={{ padding: '10px 18px', border: 0, borderRadius: 8, background: '#1a1611', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>Reload</button>
      </div>
    );
  }
}
