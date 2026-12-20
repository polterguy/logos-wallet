import type * as Msw from 'msw';

/**
 * msw, with the Date header every real LOGOS server sends, read from the test's clock. The app reads each server's time
 * from it, and the fake servers enforce expiry with the same clock, so a test that moves time moves both.
 */
const actual = jest.requireActual<typeof Msw>('msw');
const dated = <T extends Response>(r: T): T => {
  r.headers.set('date', new Date(Date.now()).toUTCString());
  return r;
};

class HttpResponse<B extends Msw.DefaultBodyType> extends actual.HttpResponse<B> {
  constructor(...args: ConstructorParameters<typeof actual.HttpResponse<B>>) {
    super(...args);
    dated(this);
  }
  static json: typeof actual.HttpResponse.json = (...a) => dated(actual.HttpResponse.json(...a));
  static text: typeof actual.HttpResponse.text = (...a) => dated(actual.HttpResponse.text(...a));
}

module.exports = { ...actual, HttpResponse };
