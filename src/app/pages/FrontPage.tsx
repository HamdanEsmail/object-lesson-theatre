import { Suspense, lazy, useEffect } from 'react';
import { desk } from '../desk';
import { go, linkTo } from '../route';
import { luggage } from '../table';
import { Camera } from './icons';
import { WakingTable } from './WakingTable';
import '../style/front.css';

const Qr = lazy(() => import('./Qr').then((m) => ({ default: m.Qr })));

export function FrontPage() {
  useEffect(() => void (document.title = 'Object Lesson: your table plays the answer'), []);
  const withPhoto = (file: File | undefined) => {
    if (!file) return;
    Object.assign(luggage, { file, ours: false });
    go('/new');
  };
  return (
    <main className="front">
      <WakingTable />
      <a className="logo front-logo" {...linkTo('/')}>Object Lesson</a>
      <div className="front-foot">
        <div>
          <h1>Ask anything at dinner. <span>Your table plays the answer.</span></h1>
          <p>Take one photo and ask one question. The things on your table get up and act it out.</p>
        </div>
        <div className="front-phone">
          <Suspense><Qr url={`${location.origin}/new`} label="QR code to open Object Lesson on your phone" /></Suspense>
          <span>Easier with<br />your phone</span>
        </div>
        <div className="front-doors">
          <label className="btn">
            <Camera /> Take a photo of your table
            <input type="file" accept="image/*" capture="environment" onChange={(e) => withPhoto(e.target.files?.[0])} onClick={() => void desk.unlock()} />
          </label>
          <nav aria-label="Other ways in">
            <a className="lk" href="/new" onClick={(e) => (e.preventDefault(), Object.assign(luggage, { file: null, ours: true }), go('/new'))}>Use our table</a>
            <a className="lk" {...linkTo('/shows')}>Watch a show</a>
            <a className="lk" {...linkTo('/how')}>How it works</a>
          </nav>
        </div>
      </div>
    </main>
  );
}
