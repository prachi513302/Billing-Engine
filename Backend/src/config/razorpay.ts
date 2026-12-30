
import Razorpay from 'razorpay';
import { env } from './env';

const keyId = env.RAZORPAY_KEY_ID;
const keySecret = env.RAZORPAY_KEY_SECRET;

if (!keyId || !keySecret) {
  throw new Error('Razorpay API credentials are missing.');
}

export const razorpay = new Razorpay({
  key_id: keyId,
  key_secret: keySecret,
});
