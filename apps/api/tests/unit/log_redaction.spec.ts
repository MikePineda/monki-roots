import { test } from '@japa/runner'
import { Writable } from 'node:stream'
import app from '@adonisjs/core/services/app'
import { Logger } from '@adonisjs/core/logger'
import { LOG_REDACTION } from '#services/log_redaction'

function recordingLogger() {
  const lines: string[] = []
  const destination = new Writable({
    write(chunk, _encoding, done) {
      lines.push(String(chunk))
      done()
    },
  })
  const logger = new Logger({ enabled: true, level: 'info', redact: LOG_REDACTION, destination })
  return { logger, lines }
}

test.group('Log redaction', () => {
  test('test_logs_never_contain_cookies_or_authorization', ({ assert }) => {
    const { logger, lines } = recordingLogger()
    const headers = {
      'cookie': 'unlocked=secret-cookie',
      'authorization': 'Bearer secret-token',
      'set-cookie': 'unlocked=secret-set-cookie',
      'accept': 'application/json',
    }

    logger.info(headers, 'bare headers')
    logger.info({ headers }, 'headers')
    logger.info({ req: { headers }, res: { headers } }, 'request and response')
    logger.info({ request: { headers } }, 'adonis request')

    const output = lines.join('')
    assert.lengthOf(lines, 4)
    assert.notInclude(output, 'secret-')
    assert.include(output, '[redacted]')
    assert.include(output, 'application/json')
  })

  test('test_logs_never_contain_what_is_recorded_about_a_person', ({ assert }) => {
    const { logger, lines } = recordingLogger()
    const person = {
      id: 'P1',
      ...{ givenName: 'secret-given', surname: 'secret-surname', displayName: 'secret-name' },
      ...{ titles: ['secret-title'], occupations: ['secret-job'], otherNames: ['secret-other'] },
    }

    logger.info(person, 'alone')
    logger.info({ person }, 'in a field')
    logger.info({ tree: { persons: [person, person] } }, 'in a tree')

    const output = lines.join('')
    assert.lengthOf(lines, 3)
    assert.notInclude(output, 'secret-')
    assert.include(output, 'P1')
  })

  test('test_app_logger_uses_the_redaction_settings', ({ assert }) => {
    const { loggers } = app.config.get<{ loggers: { app: { redact: unknown } } }>('logger')

    assert.deepEqual(loggers.app.redact, LOG_REDACTION)
  })
})
