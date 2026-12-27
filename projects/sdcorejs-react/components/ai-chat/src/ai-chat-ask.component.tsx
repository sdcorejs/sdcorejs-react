// Adapted from SDCoreJS Angular v19 at 085d4788d (components/ai-chat/src/ai-chat-ask.component), MIT.
import { SdButton } from '../../button/index.js';
import { GlyphSend } from '../../icon/src/lucide.js';
import type { Translate } from './ai-chat.labels.js';
import type { SdAiAnswer, SdAiAsk, SdAiQuestion } from './ai-chat.model.js';
import { RadioGroup } from './ai-chat-radio.js';

interface ChatAskProps {
  ask: SdAiAsk;
  answers: readonly SdAiAnswer[];
  /** Nobody can answer any more. */
  closed: boolean;
  busy: boolean;
  submitted: boolean;
  t: Translate;
  onAnswer: (answer: SdAiAnswer) => void;
  onSubmit: () => void;
}

const OTHER = Symbol('other');

/** A group of questions that go back as one message. */
export function ChatAsk({ ask, answers, closed, busy, submitted, t, onAnswer, onSubmit }: ChatAskProps) {
  const answerOf = ({ key }: SdAiQuestion) => answers.find(({ questionKey }) => questionKey === key);
  const isAnswered = (question: SdAiQuestion) => {
    const answer = answerOf(question);
    return (
      question.options.some(({ id }) => id === answer?.optionId) ||
      (!!question.allowOther && !!answer?.otherText?.trim())
    );
  };
  const count = ask.questions.filter(isAnswered).length;
  const isReady =
    count > 0 && ask.questions.every((question) => question.required === false || isAnswered(question));
  return (
    <div className="sd-ai-chat-ask">
      {ask.intro && <div>{ask.intro}</div>}
      {ask.questions.map((question, index) => {
        const answer = answerOf(question);
        const isOther = answer?.otherText !== undefined;
        const other = t('other') + (closed && answer?.otherText ? ': ' + answer.otherText : '');
        return (
          <fieldset key={question.key} disabled={closed || busy}>
            <legend>{`${index + 1}. ${question.question}`}</legend>
            <RadioGroup
              className="sd-ai-chat-ask__options"
              label={question.question}
              options={[
                ...question.options.map(({ id, label }) => ({
                  value: id as string | symbol,
                  content: label,
                })),
                ...(question.allowOther ? [{ value: OTHER, content: other }] : []),
              ]}
              picked={isOther ? OTHER : answer?.optionId}
              pickOnMove
              onPick={(value) => {
                const isPicked = value === (isOther ? OTHER : answer?.optionId);
                if (isPicked) onAnswer({ questionKey: question.key });
                else if (typeof value === 'symbol') onAnswer({ questionKey: question.key, otherText: '' });
                else onAnswer({ questionKey: question.key, optionId: value });
              }}
            />
            {isOther && !closed && (
              <input
                maxLength={200}
                placeholder={t('answer-placeholder')}
                aria-label={question.question}
                value={answer.otherText}
                onChange={({ target }) => onAnswer({ questionKey: question.key, otherText: target.value })}
              />
            )}
          </fieldset>
        );
      })}
      <div className="sd-ai-chat-ask__footer">
        {closed ? (
          <small>{t(submitted ? 'answers-sent' : 'ask-closed')}</small>
        ) : (
          <>
            <small>{t('answered', { k: count, n: ask.questions.length })}</small>
            <SdButton
              size="sm"
              type="fill"
              color="primary"
              prefixIcon={<GlyphSend />}
              title={t('send-answers')}
              tooltip={isReady ? undefined : t('required-answers')}
              disabled={!isReady || busy}
              onClick={onSubmit}
            />
          </>
        )}
      </div>
    </div>
  );
}
