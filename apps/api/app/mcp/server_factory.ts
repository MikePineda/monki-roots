import { McpServer } from '@modelcontextprotocol/server'
import { MCP_INSTRUCTIONS } from '#mcp/instructions'
import { registerTool } from '#mcp/tool'
import type { ToolCaller, ToolServices } from '#mcp/tool'
import { getCoincidences } from '#mcp/tools/get_coincidences'
import { getLine } from '#mcp/tools/get_line'
import { getJourney } from '#mcp/tools/get_journey'
import { getLongestLines } from '#mcp/tools/get_longest_lines'
import { getPerson } from '#mcp/tools/get_person'
import { getRelationship } from '#mcp/tools/get_relationship'
import { getTreeOverview } from '#mcp/tools/get_tree_overview'
import { listFacts } from '#mcp/tools/list_facts'
import { listLineEnds } from '#mcp/tools/list_line_ends'
import { listAncestors, listDescendants } from '#mcp/tools/list_relatives'
import { queryPeople } from '#mcp/tools/query_people'
import { searchPeople } from '#mcp/tools/search_people'

/** A server for one request and one connection: `/mcp` keeps no session. */
export function createMcpServer(caller: ToolCaller, services: ToolServices): McpServer {
  const server = new McpServer(
    { name: 'monki-roots', version: '1.0.0' },
    { instructions: MCP_INSTRUCTIONS }
  )
  registerTool(server, caller, services, getTreeOverview)
  registerTool(server, caller, services, searchPeople)
  registerTool(server, caller, services, getPerson)
  registerTool(server, caller, services, getRelationship)
  registerTool(server, caller, services, listAncestors)
  registerTool(server, caller, services, listDescendants)
  registerTool(server, caller, services, getLine)
  registerTool(server, caller, services, getLongestLines)
  registerTool(server, caller, services, getJourney)
  registerTool(server, caller, services, listLineEnds)
  registerTool(server, caller, services, queryPeople)
  registerTool(server, caller, services, listFacts)
  registerTool(server, caller, services, getCoincidences)
  return server
}
