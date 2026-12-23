import { args, BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { parseLivingPolicy } from '#domain/living_policies'
import { describeLiving, livingPortraitsNow, parseLivingPortraits } from '#domain/living_portraits'
import { reportingFailures } from '#services/command_output'
import { TreePolicyChanger } from '#services/tree_policy_changer'
import { TreeRegistry } from '#services/tree_registry'

export default class TreePolicy extends BaseCommand {
  static override commandName = 'tree:policy'
  static override description = 'Choose what a tree tells about living persons'
  static override options: CommandOptions = { startApp: true }

  @args.string({ description: 'Slug of the tree' })
  declare slug: string

  @flags.string({ description: 'name_only, hidden or full' })
  declare living?: string

  @flags.string({ description: 'Portraits of living persons: shown or hidden' })
  declare livingPortraits?: string

  @flags.number({ description: 'Persons born before this year count as legendary' })
  declare legendCutoff?: number

  override async run() {
    await reportingFailures(this, async () => {
      const { slug, living, livingPortraits, legendCutoff } = this
      const changer = await this.app.container.make(TreePolicyChanger)
      const version = await changer.change(slug, {
        livingPolicy: living === undefined ? undefined : parseLivingPolicy(living),
        livingPortraitsShown:
          livingPortraits === undefined ? undefined : parseLivingPortraits(livingPortraits),
        legendCutoffYear: legendCutoff,
      })
      const registry = await this.app.container.make(TreeRegistry)
      const trees = await registry.list()
      const saved = trees.find((tree) => tree.slug === slug)!
      this.logger.info(`living persons: ${describeLiving(saved)}`)
      if (livingPortraits !== undefined && livingPortraits !== livingPortraitsNow(saved)) {
        const served = saved.snapshotPolicy ?? saved.livingPolicy
        this.logger.warning(
          `--living-portraits=${livingPortraits} is saved, but has no effect while what is served is ${served}`
        )
      }
      this.logger.success(
        version === null
          ? `Policy of ${slug} saved. It has no snapshot yet.`
          : `Policy of ${slug} saved. Serving version ${version}.`
      )
    })
  }
}
