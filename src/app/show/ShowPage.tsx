import { useEffect } from 'react';
import { Lost } from '../App';
import { Peeping } from '../figure/Peeping';
import { go, linkTo } from '../route';
import { pack } from '../table';
import { type ShowData, useLiveShow } from './data';
import { Evening } from './Evening';
import { Forget } from './Forget';
import { type RecordedId, isRecorded, useRecordedShow } from './recorded';
import '../style/show.css';

/** One show, from the dressing room to the programme. The same address works on every phone and after a reload. */
export default function ShowPage({ code, together = false }: { code: string; together?: boolean }) {
  return isRecorded(code) ? <Recorded id={code} together={together} /> : <Live code={code} together={together} />;
}
const Recorded = ({ id, together }: { id: RecordedId; together: boolean }) => <Page data={useRecordedShow(id, together)} />;
const Live = ({ code, together }: { code: string; together: boolean }) => <Page data={useLiveShow(code, together)} />;

function Page({ data }: { data: ShowData | null | undefined }) {
  const title = data?.view.header?.title ?? data?.view.question;
  useEffect(() => void (title && (document.title = `${title}. Object Lesson`)), [title]);
  if (data === undefined) return <main className="page velvet" aria-busy="true"><p className="show-wait">Looking for your seats</p></main>;
  if (data === null) return <Lost say="This show is not here any more. Photos and shows are deleted after a day." />;
  const { status, problem, question } = data.view;
  if (status === 'refused' || status === 'failed') return <NoShow data={data} say={problem?.say} refused={status === 'refused'} question={question} />;
  return <Evening data={data} />;
}

function NoShow({ data, say, refused, question }: { data: ShowData; say: string | undefined; refused: boolean; question: string }) {
  const again = (words: string) => {
    pack({ question: words });
    go('/new');
  };
  return (
    <main className="page velvet">
      <header className="bar"><a className="logo" {...linkTo('/')}>Object Lesson</a></header>
      <div className="wrap no-show">
        <h1>{refused ? 'Not this one.' : 'No show tonight.'}</h1>
        <p className="cray no-show-ask">{question}</p>
        <p className="no-show-say">{say ?? 'The actors got lost on the way to the stage. Please ask again.'}</p>
        <button className="btn" onClick={() => again(refused ? '' : question)}>{refused ? 'Ask something else' : 'Try it again'}</button>
        <a className="btn plain" {...linkTo('/shows')}>Watch a recorded show</a>
        <Forget data={data} />
      </div>
      <Peeping mood={refused ? 'puzzled' : 'sad'} />
    </main>
  );
}
