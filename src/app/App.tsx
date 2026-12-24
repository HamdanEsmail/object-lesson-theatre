import { ConvexProvider, useConvexConnectionState } from 'convex/react';
import { Component, type ReactNode, Suspense, lazy, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { backend } from './backend';
import { report } from './errors';
import { Peeping } from './figure/Peeping';
import { FrontPage } from './pages/FrontPage';
import { linkTo, usePath } from './route';

const NewPage = lazy(() => import('./pages/NewPage'));
const ShowPage = lazy(() => import('./show/ShowPage'));
const VotePage = lazy(() => import('./pages/VotePage'));
const ShowsPage = lazy(() => import('./pages/ShowsPage'));
const HowPage = lazy(() => import('./pages/HowPage'));
const SpeedPage = lazy(() => import('./speed/SpeedPage')); // for measuring a phone; nothing links to it

export function App() {
  const path = usePath();
  const was = useRef(path);
  useEffect(() => {
    if (was.current === path) return;
    was.current = path;
    // A new page: screen readers and the Tab key begin at its top.
    const root = document.getElementById('root')!;
    root.tabIndex = -1;
    root.focus({ preventScroll: true });
  }, [path]);
  return (
    <ConvexProvider client={backend}>
      <Net key={path}>
        <Suspense fallback={<div className="page velvet" aria-busy="true" />}>{pageAt(path)}</Suspense>
      </Net>
      <Offline />
    </ConvexProvider>
  );
}

function pageAt(path: string): ReactNode {
  const [first = '', code = ''] = path.split('/').filter(Boolean);
  if (!first) return <FrontPage />;
  if (first === 'new') return <NewPage />;
  if (first === 's' && code) return <ShowPage key={code} code={code} />;
  if (first === 't' && code) return <ShowPage key={code} code={code} together />;
  if (first === 'v' && code) return <VotePage code={code} />;
  if (first === 'shows') return <ShowsPage />;
  if (first === 'how') return <HowPage />;
  if (first === 'speed') return <SpeedPage />;
  return <Lost say="There is no stage at this address." />;
}

export function Lost({ say }: { say: string }) {
  return (
    <main className="page velvet">
      <header className="bar"><a className="logo" {...linkTo('/')}>Object Lesson</a></header>
      <div className="wrap" style={{ display: 'grid', gap: 22, paddingTop: 60 }}>
        <h1>{say}</h1>
        <p>The things on your table are still waiting for a question.</p>
        <a className="btn" {...linkTo('/')}>Go to the front door</a>
      </div>
      <Peeping mood="puzzled" />
    </main>
  );
}

/** Says so when the line is gone for longer than a moment. What is already here goes on playing. */
const watchLine = (changed: () => void) => {
  addEventListener('online', changed);
  addEventListener('offline', changed);
  return () => {
    removeEventListener('online', changed);
    removeEventListener('offline', changed);
  };
};

function Offline() {
  // A socket can look open for a while after the phone has lost its connection, so the browser is asked too.
  const onLine = useSyncExternalStore(watchLine, () => navigator.onLine);
  const { isWebSocketConnected, hasEverConnected } = useConvexConnectionState();
  const [long, setLong] = useState(false);
  useEffect(() => {
    if (isWebSocketConnected && onLine) return setLong(false);
    const timer = setTimeout(() => setLong(true), hasEverConnected ? 4000 : 9000);
    return () => clearTimeout(timer);
  }, [isWebSocketConnected, hasEverConnected, onLine]);
  return <div role="status">{long && <div className="offline">No connection. I keep trying.</div>}</div>;
}

/** Catches what breaks while a page is drawn, so that nobody ever sees an empty screen. */
class Net extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError = () => ({ broken: true });
  override componentDidCatch(error: unknown) {
    report(error);
  }
  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="page velvet">
        <div className="wrap" style={{ display: 'grid', gap: 22, paddingTop: 90 }}>
          <h1>Something fell off the stage.</h1>
          <p>It was our mistake, not yours. Loading the page again usually helps.</p>
          <button className="btn" onClick={() => location.reload()}>Load it again</button>
        </div>
      </main>
    );
  }
}
