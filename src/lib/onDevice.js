// The demo ('guest') and your own log without an account ('local') have no email address.
export const onDevice = userEmail => userEmail === 'guest' || userEmail === 'local'
