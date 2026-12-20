const DetoxCircusEnvironment = require('detox/runners/jest/testEnvironment');

/**
 * Detox's environment, which also tells the flows whether the last flow
 * failed (`global.__e2eFlowFailed`). A failed flow can leave something over
 * the app that a React Native reload doesn't take away, a UIKit context
 * menu for one, and every later flow in the file then failed on it; the
 * flows' beforeEach starts a new app process after a failure instead.
 */
class Environment extends DetoxCircusEnvironment {
  async handleTestEvent(event, state) {
    await super.handleTestEvent(event, state);
    if (event.name === 'test_fn_failure' || event.name === 'hook_failure') {
      this.global.__e2eFlowFailed = true;
    }
  }
}

module.exports = Environment;
