// Chat items in the store, shared by the host and the guests: replies, reactions and
// "point at this" messages that carry a spot on the shared tab.

import { colorForSlot } from '../core/cursor.js?v=236806b4a3';
import { REACTIONS, applyReaction } from '../core/room.js?v=236806b4a3';

const MAX = 300;

/** Adds a message. people: [{ slot, name }]. Returns the stored item. */
export function addChat(S, { id, slot, text, at, reply, spot }, mySlot) {
  if (S.chat.some((m) => m.id === id)) return null;
  const who = (s) => S.people.find((p) => p.slot === s)?.name || '';
  const target = reply ? S.chat.find((m) => m.id === reply) : null;
  const item = {
    id,
    slot,
    text,
    at: at || Date.now(),
    name: slot === mySlot ? S.name : who(slot),
    me: slot === mySlot,
    color: colorForSlot(slot),
    reply: target ? reply : '',
    replyName: target?.name || '',
    replyText: target ? target.text.slice(0, 80) : '',
    spot: spot || null,
    reactions: {},
    list: [],
  };
  S.chat.push(item);
  if (S.chat.length > MAX) S.chat.splice(0, S.chat.length - MAX);
  if (S.panel !== 'chat' && slot !== mySlot) S.unread++;
  return item;
}

/** Applies one reaction change and refreshes the item's display list. */
export function reactChat(S, id, key, slot, on, mySlot) {
  const item = S.chat.find((m) => m.id === id);
  if (!item) return false;
  item.reactions = applyReaction(item.reactions, key, slot, on);
  item.list = REACTIONS.filter((k) => item.reactions[k]).map((k) => ({ key: k, count: item.reactions[k].length, mine: item.reactions[k].includes(mySlot) }));
  return true;
}

/** Whether this seat already reacted with key on a message. */
export const hasReacted = (S, id, key, slot) => !!S.chat.find((m) => m.id === id)?.reactions[key]?.includes(slot);
