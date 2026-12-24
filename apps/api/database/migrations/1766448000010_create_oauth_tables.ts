import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * The authorization server behind `/mcp` (docs/CONTRACTS.md, "Assistants").
 * A grant belongs to one tree. Request ids, codes and tokens are stored only as
 * their SHA-256. Every moment is a whole number of epoch milliseconds: they are
 * compared all the time, and a text can be written in more than one way.
 */
export default class extends BaseSchema {
  override async up() {
    this.schema.createTable('oauth_clients', (table) => {
      table.increments('id').notNullable()
      table.string('client_id', 64).notNullable().unique()
      table.string('client_name', 200).nullable()
      table.text('redirect_uris').notNullable()
      // Null until somebody approves: what nobody approved is pruned.
      table.bigInteger('last_granted_at').nullable()
      table.bigInteger('created_at').notNullable().index()
    })

    this.schema.createTable('oauth_grants', (table) => {
      table.increments('id').notNullable()
      table.integer('tree_id').notNullable().references('id').inTable('trees').onDelete('CASCADE')
      table
        .integer('oauth_client_id')
        .notNullable()
        .references('id')
        .inTable('oauth_clients')
        .onDelete('CASCADE')
        .index()
      table.text('redirect_uri').notNullable()
      // The passphrase it was approved with: a new one ends the grant.
      table.string('passphrase_generation').notNullable()
      table.bigInteger('last_used_at').nullable()
      table.bigInteger('revoked_at').nullable()
      table.bigInteger('expires_at').notNullable()
      table.bigInteger('created_at').notNullable()
      table.index(['tree_id', 'revoked_at'])
    })

    this.schema.createTable('oauth_authorization_requests', (table) => {
      table.increments('id').notNullable()
      table.string('request_hash', 64).notNullable().unique()
      table
        .integer('oauth_client_id')
        .notNullable()
        .references('id')
        .inTable('oauth_clients')
        .onDelete('CASCADE')
      table.text('redirect_uri').notNullable()
      table.text('state').nullable()
      table.string('code_challenge', 128).notNullable()
      table.bigInteger('expires_at').notNullable().index()
      table.bigInteger('decided_at').nullable()
      table
        .integer('oauth_grant_id')
        .nullable()
        .references('id')
        .inTable('oauth_grants')
        .onDelete('CASCADE')
        .index()
      table.string('code_hash', 64).nullable().unique()
      table.bigInteger('code_expires_at').nullable()
      table.bigInteger('code_used_at').nullable()
      table.bigInteger('created_at').notNullable()
      table.index(['oauth_client_id', 'expires_at'])
    })

    this.schema.createTable('oauth_tokens', (table) => {
      table.increments('id').notNullable()
      table
        .integer('oauth_grant_id')
        .notNullable()
        .references('id')
        .inTable('oauth_grants')
        .onDelete('CASCADE')
        .index()
      table.string('kind', 16).notNullable()
      table.string('token_hash', 64).notNullable().unique()
      table.bigInteger('expires_at').notNullable().index()
      table.bigInteger('created_at').notNullable()
    })

    // Kept as long as the grant, to tell a replay whenever it comes. So as little as possible.
    this.schema.createTable('oauth_used_refresh_tokens', (table) => {
      table.string('token_hash', 64).notNullable().primary()
      table
        .integer('oauth_grant_id')
        .notNullable()
        .references('id')
        .inTable('oauth_grants')
        .onDelete('CASCADE')
      table.bigInteger('used_at').notNullable()
      // Gives the same pair to a retry. Null once that pair has refreshed.
      table.string('salt', 22).nullable()
      table.index(['oauth_grant_id', 'used_at'])
    })
  }

  override async down() {
    this.schema.dropTable('oauth_used_refresh_tokens')
    this.schema.dropTable('oauth_tokens')
    this.schema.dropTable('oauth_authorization_requests')
    this.schema.dropTable('oauth_grants')
    this.schema.dropTable('oauth_clients')
  }
}
