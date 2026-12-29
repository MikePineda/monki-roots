import type { ApiClient, ApiResponse } from '@japa/api-client'
import { TreeFeedbackFactory } from '#database/factories/tree_feedback_factory'
import { FACTORY_DEVICE_KEY } from '#database/factories/tree_invitation_factory'
import { TreeVisitorFactory } from '#database/factories/tree_visitor_factory'
import type Tree from '#models/tree'
import { inviteTo } from '#tests/support/invitations'

export interface RouteCall {
  method: string
  path: string
  /** Left out for a GET. */
  body?: unknown
}

/** The rows of one tree that the addresses of its routes name. */
export interface RouteRows {
  invitation: number
  visitor: number
  feedback: number
}

/** Who a route of a tree answers: anybody, whoever has it unlocked, or only who keeps it. */
export const TREE_ROUTES = {
  'show': 'anybody',
  'unlock': 'anybody',
  'lock': 'anybody',
  'invitations.redeem': 'anybody',
  'snapshot': 'unlocked',
  'portraits.index': 'unlocked',
  'portraits.show': 'unlocked',
  'invitations.index': 'unlocked',
  'invitations.store': 'unlocked',
  'invitations.destroy': 'unlocked',
  'visitor.show': 'unlocked',
  'visitor.update': 'unlocked',
  'feedback.store': 'unlocked',
  'visitors.index': 'keeper',
  'visitors.destroy': 'keeper',
  'feedback.index': 'keeper',
  'feedback.update': 'keeper',
  'feedback.destroy': 'keeper',
} as const

export type TreeRouteName = keyof typeof TREE_ROUTES

export const routesFor = (who: (typeof TREE_ROUTES)[TreeRouteName]) =>
  (Object.keys(TREE_ROUTES) as TreeRouteName[]).filter((name) => TREE_ROUTES[name] === who)

/**
 * A call of each route of a tree that works for whoever may make it: `S000100` has a
 * portrait in the tests that ask for one, and the rows are of that tree.
 */
export function treeRouteCall(name: TreeRouteName, slug: string, rows: RouteRows): RouteCall {
  const at = (action = '') => `/api/v1/trees/${slug}${action && `/${action}`}`
  const calls: Record<TreeRouteName, RouteCall> = {
    'show': { method: 'GET', path: at() },
    'unlock': { method: 'POST', path: at('unlock'), body: { passphrase: 'not the passphrase' } },
    'lock': { method: 'POST', path: at('lock'), body: {} },
    'invitations.redeem': { method: 'POST', path: at('invitations/redeem'), body: { secret: 'x' } },
    'snapshot': { method: 'GET', path: at('snapshot') },
    'portraits.index': { method: 'GET', path: at('portraits') },
    'portraits.show': { method: 'GET', path: at('portraits/S000100') },
    'invitations.index': { method: 'GET', path: at('invitations') },
    'invitations.store': { method: 'POST', path: at('invitations'), body: {} },
    'invitations.destroy': {
      ...{ method: 'DELETE', path: at(`invitations/${rows.invitation}`), body: {} },
    },
    'visitor.show': { method: 'GET', path: at('visitor') },
    'visitor.update': {
      ...{ method: 'PUT', path: at('visitor') },
      body: { name: 'Brisella Fizzlemoor', identity: { kind: 'other' } },
    },
    'feedback.store': { method: 'POST', path: at('feedback'), body: { text: 'Not right.' } },
    'visitors.index': { method: 'GET', path: at('visitors') },
    'visitors.destroy': { method: 'DELETE', path: at(`visitors/${rows.visitor}`), body: {} },
    'feedback.index': { method: 'GET', path: at('feedback') },
    'feedback.update': {
      ...{ method: 'PATCH', path: at(`feedback/${rows.feedback}`), body: { state: 'seen' } },
    },
    'feedback.destroy': { method: 'DELETE', path: at(`feedback/${rows.feedback}`), body: {} },
  }
  return calls[name]
}

/** A new row of that tree behind every address that names one. */
export async function rowsBehindTheRoutesOf(tree: Tree): Promise<RouteRows> {
  const { invitation } = await inviteTo(tree)
  const visitor = await TreeVisitorFactory.merge({ treeId: tree.id }).create()
  const feedback = await TreeFeedbackFactory.merge({ treeId: tree.id }).create()
  return { invitation: invitation.id, visitor: visitor.id, feedback: feedback.id }
}

/** Makes the call as a browser with that cookie and the device key of the factories. */
export function callRoute(
  client: ApiClient,
  call: RouteCall,
  cookie: string
): Promise<ApiResponse> {
  const request = client
    .request(call.path, call.method)
    .header('cookie', cookie)
    .header('x-device-key', FACTORY_DEVICE_KEY)
  return call.body === undefined ? request : request.json(call.body as object)
}

/** The status of an answer, with the code of its error when it is one. */
export function outcomeOf(response: ApiResponse): string {
  const status = response.status()
  return status >= 400 ? `${status} ${response.body().code}` : String(status)
}
