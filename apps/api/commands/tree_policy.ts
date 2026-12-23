import { args, BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { parseLivingPolicy } from '#domain/living_policies'
import { reportingFailures } from '#services/command_output'
import { TreePolicyChanger } from '#services/tree_policy_changer'

export default class TreePolicy extends BaseCommand {
  static override commandName = 'tree:policy'
  static override description = 'Choose what a tree tells about living persons'
  static override options: CommandOptions = { startApp: true }

  @args.string({ description: 'Slug of the tree' })
  declare slug: string

  @flags.string({ description: 'name_only, hidden or full', required: true })
  declare living: string

  @flags.number({ description: 'Persons born before this year count as legendary' })
  declare legendCutoff?: number

  override async run() {
    await reportingFailures(this, async () => {
      const changer = await this.app.container.make(TreePolicyChanger)
      const version = await changer.change(this.slug, {
        livingPolicy: parseLivingPolicy(this.living),
        legendCutoffYear: this.legendCutoff,
      })
      this.logger.success(
        version === null
          ? `Policy of ${this.slug} saved. It has no snapshot yet.`
          : `Policy of ${this.slug} saved. Serving version ${version}.`
      )
    })
  }
}
