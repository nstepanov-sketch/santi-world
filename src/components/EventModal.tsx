import React, { useEffect } from 'react';
import { Award, Newspaper, Sparkles, Sun, Trophy } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import type { TurnEventModal } from '../game/types';

interface EventModalProps {
  modal: TurnEventModal;
  onDismiss: () => void;
  onReturnToMenu?: () => void;
}

export const EventModal: React.FC<EventModalProps> = ({
  modal,
  onDismiss,
  onReturnToMenu,
}) => {
  useEffect(() => {
    switch (modal.kind) {
      case 'weekend':
        soundEngine.playSfx('weekend');
        break;
      case 'wild_willy':
        soundEngine.playSfx('willy');
        soundEngine.speak(modal.title, 'willy');
        break;
      case 'lottery':
        soundEngine.playSfx('lottery');
        break;
      case 'barrel':
        soundEngine.playSfx('barrel');
        break;
      case 'diploma':
        soundEngine.playSfx('graduate');
        break;
      case 'crash':
        soundEngine.playSfx('crash');
        break;
      case 'victory':
        soundEngine.playSfx('victory');
        soundEngine.speak(modal.title, 'narrator');
        break;
      case 'newspaper':
        soundEngine.playSfx('newspaper');
        break;
      default:
        soundEngine.playSfx('click');
    }
  }, [modal.id, modal.kind, modal.title]);

  const isNewspaper = modal.kind === 'newspaper' || modal.kind === 'crash';
  const isVictory = modal.kind === 'victory';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-sheet event-modal">
        <div className="event-modal-body">
          {isNewspaper ? (
            <div className="newspaper-header">
              <Newspaper size={18} style={{ display: 'inline', verticalAlign: '-3px', marginRight: 6 }} />
              {modal.subtitle || 'The Fast Lane Gazette'}
            </div>
          ) : modal.kind === 'weekend' ? (
            <span className="pill pill-amber">
              <Sun size={14} /> {modal.subtitle || 'Weekend Postcard'}
            </span>
          ) : modal.kind === 'victory' ? (
            <span className="pill pill-sage">
              <Trophy size={14} /> Champion of the Fast Lane
            </span>
          ) : modal.kind === 'diploma' ? (
            <span className="pill pill-teal">
              <Award size={14} /> Official Diploma
            </span>
          ) : modal.subtitle ? (
            <span className="pill">{modal.subtitle}</span>
          ) : null}

          {modal.portrait && (
            <img className="event-portrait" src={modal.portrait} alt={modal.title} />
          )}

          <h2 className="display" style={{ margin: '4px 0 0', fontSize: '1.5rem' }}>
            {modal.title}
          </h2>

          <p
            style={{
              margin: 0,
              color: 'var(--ink-muted)',
              fontSize: '0.94rem',
              lineHeight: 1.55,
              whiteSpace: 'pre-line',
            }}
          >
            {modal.body}
          </p>

          {(modal.cost !== undefined ||
            modal.gain !== undefined ||
            modal.happinessDelta !== undefined ||
            modal.hoursLost !== undefined) && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
              {typeof modal.cost === 'number' && modal.cost > 0 && (
                <span className="pill pill-crimson mono">-${modal.cost}</span>
              )}
              {typeof modal.gain === 'number' && modal.gain > 0 && (
                <span className="pill pill-sage mono">+${modal.gain}</span>
              )}
              {typeof modal.hoursLost === 'number' && modal.hoursLost > 0 && (
                <span className="pill pill-amber mono">-{modal.hoursLost} Hours</span>
              )}
              {typeof modal.happinessDelta === 'number' && modal.happinessDelta !== 0 && (
                <span
                  className={`pill mono ${modal.happinessDelta > 0 ? 'pill-sage' : 'pill-crimson'}`}
                >
                  {modal.happinessDelta > 0 ? `+${modal.happinessDelta}` : modal.happinessDelta} Happiness
                </span>
              )}
            </div>
          )}
        </div>

        <div className="interior-footer" style={{ justifyContent: 'center' }}>
          {isVictory ? (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button type="button" className="btn btn-primary" onClick={onDismiss}>
                <Sparkles size={16} /> Keep Playing
              </button>
              {onReturnToMenu && (
                <button type="button" className="btn btn-outline" onClick={onReturnToMenu}>
                  Main Menu
                </button>
              )}
            </div>
          ) : (
            <button type="button" className="btn btn-primary btn-lg" onClick={onDismiss}>
              Continue
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
