import { HttpErrorResponse } from '@angular/common/http';
import { toApiError } from './api-error';

describe('toApiError', () => {
  it('reads RFC 9457 problem details including field errors', () => {
    const err = new HttpErrorResponse({
      status: 400,
      error: {
        title: 'Validation failed',
        status: 400,
        detail: 'One or more fields are invalid.',
        errors: { title: 'must not be blank' },
      },
    });

    expect(toApiError(err)).toEqual({
      status: 400,
      title: 'Validation failed',
      message: 'One or more fields are invalid.',
      fieldErrors: { title: 'must not be blank' },
    });
  });

  it('reports an unreachable backend for network failures', () => {
    const err = new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' });
    expect(toApiError(err).title).toBe('Backend unreachable');
  });

  it('reports an unreachable backend when the dev proxy returns a bare 5xx', () => {
    const err = new HttpErrorResponse({ status: 504, error: 'Gateway Timeout' });
    expect(toApiError(err).title).toBe('Backend unreachable');
  });

  it('keeps problem details from a real 5xx', () => {
    const err = new HttpErrorResponse({
      status: 500,
      error: { title: 'Internal Server Error', status: 500, detail: 'boom' },
    });
    expect(toApiError(err).message).toBe('boom');
  });
});
