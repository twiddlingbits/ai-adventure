import type { Conditions, ObjectMove, RuleEffect } from './adventure.ts';
import type { SetValue } from './properties.ts';

type Placement = { location: string } | { inside: string };
type Destination = ObjectMove['to'] | 'here';

export interface AutoMove {
  type: 'moveObject';
  objectId: string;
  from: 'inventory' | 'here' | 'offstage' | Placement;
  to: Destination;
}

export interface Batch {
  type: 'moveObjects';
  objectIds: string[];
  from: ('inventory' | 'here')[];
  to: Destination;
  except?: { objectId: string; if: Conditions }[];
}

export type AutoEffect = RuleEffect | AutoMove | Batch;

export type ContactRule = {
  if?: Conditions;
  minPresent?: number;
  minStationary?: number;
  eachStationary?: { property: string; value: SetValue };
  depart?: { location: string } | 'offstage';
  text?: string;
  interrupt?: boolean;
} & ({ effect?: AutoEffect; effects?: never } | { effect?: never; effects: AutoEffect[] });

export interface RoamingMember {
  objectId: string;
  delay?: number;
  if?: Conditions;
}

export type RoamingGroup = {
  id: string;
  members: RoamingMember[];
  advanceOn: string[];
  if?: Conditions;
  pursueIn?: string[];
  blockRetreat?: boolean;
  blockText?: string;
  onContact?: ContactRule[];
} & (
  | { itinerary: string[]; neighbors?: never }
  | { itinerary?: never; neighbors: Record<string, string[]> }
);
