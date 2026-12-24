import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { test } from '@japa/runner'
import { abortedWithoutAnswer } from '#mcp/http/web_bridge'

const newResponse = () => new ServerResponse(new IncomingMessage(new Socket()))

test.group('Whoever hangs up', () => {
  test('test_it_is_told_before_and_after_the_look', ({ assert }) => {
    const [gone, going, staying] = [newResponse(), newResponse(), newResponse()]
    gone.destroy()

    const signals = [gone, going, staying].map((response) => abortedWithoutAnswer(response).signal)
    going.emit('close')

    assert.deepEqual(
      signals.map(({ aborted }) => aborted),
      [true, true, false]
    )
  })

  test('test_an_answer_that_was_sent_is_not_given_up', ({ assert }) => {
    const answered = newResponse()
    Object.defineProperty(answered, 'writableFinished', { value: true })

    const { signal } = abortedWithoutAnswer(answered)
    answered.emit('close')

    assert.isFalse(signal.aborted)
  })
})
