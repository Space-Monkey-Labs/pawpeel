import resend
import os
from dotenv import load_dotenv

load_dotenv(dotenv_path="../.env")
resend.api_key = os.getenv("RESEND_API_KEY")

email = "renedena842@gmail.com"

# --- ORDER CONFIRMED EMAIL ---
html_confirmed = """
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #FFFBE6; color: #121212;">
    <div style="background-color: #EF6D55; padding: 24px; text-align: center; border: 4px solid #3E2A1B; border-radius: 20px 20px 0 0; box-shadow: 4px 4px 0px 0px #3E2A1B;">
        <h1 style="color: #ffffff; margin: 0; font-size: 32px; font-weight: 900; text-transform: uppercase; letter-spacing: 1px; text-shadow: 2px 2px 0px #3E2A1B;"><span style="color:#3E2A1B;">Paw</span>Peel 🐾</h1>
    </div>
    <div style="padding: 30px; border: 4px solid #3E2A1B; border-top: none; border-radius: 0 0 20px 20px; background-color: #ffffff; box-shadow: 4px 4px 0px 0px #3E2A1B;">
        <h2 style="text-transform: uppercase; font-size: 24px; font-weight: 900; margin-top: 0; color: #121212; border-bottom: 4px solid #000; padding-bottom: 10px;">Order Confirmed! 🎉</h2>
        <p style="font-size: 16px; line-height: 1.5; font-weight: bold; margin-top: 20px;">Hi Rene,</p>
        <p style="font-size: 15px; line-height: 1.5; color: #4b5563;">We've received your order and our printing team is already getting your custom pet stickers ready! Here are your order details:</p>
        
        <div style="background-color: #FFFBE6; padding: 20px; border: 3px solid #000; border-radius: 12px; margin: 24px 0;">
            <p style="margin-top: 0; font-weight: 900; font-size: 16px; text-transform: uppercase; color: #EF6D55; border-bottom: 2px dashed #3E2A1B; padding-bottom: 8px;">Order TEST-001</p>
            <ul style="margin-bottom: 0; padding-left: 20px; font-weight: bold; line-height: 1.6; color: #121212;">
                <li>10x Die Cut Stickers</li>
            </ul>
        </div>
        
        <table style="width: 100%; border-collapse: collapse; margin: 20px 0; border-top: 3px solid #000; border-bottom: 3px solid #000;">
            <tr>
                <td style="padding: 10px 0; font-weight: 900; font-size: 18px; text-transform: uppercase;">Total Paid:</td>
                <td style="padding: 10px 0; text-align: right; font-weight: 900; font-size: 20px; color: #EF6D55;">$25.00</td>
            </tr>
        </table>
        
        <h3 style="text-transform: uppercase; font-size: 16px; font-weight: 900; margin-top: 24px; color: #121212;">Shipping Address:</h3>
        <div style="background-color: #f8fafc; padding: 15px; border: 2px solid #cbd5e1; border-radius: 8px; font-family: monospace; font-size: 14px; line-height: 1.5; color: #334155; font-weight: bold;">
            Rene<br>123 Fake St<br>Springfield, IL 62704
        </div>

        <div style="text-align: center; margin-top: 32px;">
            <a href="https://pawpeel.com" target="_blank" style="display: inline-block; background-color: #FFC107; color: #000000; text-decoration: none; padding: 14px 28px; font-size: 16px; font-weight: 900; text-transform: uppercase; border: 3px solid #000; border-radius: 12px; box-shadow: 3px 3px 0px 0px #000;">
                Visit Our Site 🐾
            </a>
        </div>
        
        <p style="margin-top: 30px; font-size: 13px; line-height: 1.5; color: #64748b; font-weight: bold; text-align: center;">
            Have questions about your design or shipping? Reply directly to this email or contact us at <a href="mailto:official@updates.pawpeel.com" style="color: #EF6D55; text-decoration: underline;">official@updates.pawpeel.com</a>.
        </p>
    </div>
    <div style="text-align: center; margin-top: 20px; color: #94a3b8; font-size: 12px; font-weight: bold;">
        <div style="margin-bottom: 10px;">
            <a href="https://www.tiktok.com/@pawpeel" style="color: #94a3b8; text-decoration: none; margin: 0 10px;">TikTok</a> |
            <a href="https://www.facebook.com/profile.php?id=61591732273791" style="color: #94a3b8; text-decoration: none; margin: 0 10px;">Facebook</a> |
            <a href="https://www.instagram.com/pawpeelstickers/" style="color: #94a3b8; text-decoration: none; margin: 0 10px;">Instagram</a>
        </div>
        <p>© 2026 PawPeel. All rights reserved. Keep Pawsing!</p>
    </div>
</div>
"""

# --- SHIPPED EMAIL ---
html_shipped = """
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #FFFBE6; color: #121212;">
    <div style="background-color: #EF6D55; padding: 24px; text-align: center; border: 4px solid #3E2A1B; border-radius: 20px 20px 0 0; box-shadow: 4px 4px 0px 0px #3E2A1B;">
        <h1 style="color: #ffffff; margin: 0; font-size: 32px; font-weight: 900; text-transform: uppercase; letter-spacing: 1px; text-shadow: 2px 2px 0px #3E2A1B;"><span style="color:#3E2A1B;">Paw</span>Peel 🐾</h1>
    </div>
    <div style="padding: 30px; border: 4px solid #3E2A1B; border-top: none; border-radius: 0 0 20px 20px; background-color: #ffffff; box-shadow: 4px 4px 0px 0px #3E2A1B;">
        <h2 style="text-transform: uppercase; font-size: 24px; font-weight: 900; margin-top: 0; color: #EF6D55; border-bottom: 4px solid #3E2A1B; padding-bottom: 10px;">Stickers Shipped! 🚀</h2>
        <p style="font-size: 16px; line-height: 1.5; font-weight: bold; margin-top: 20px;">Hi Rene,</p>
        <p style="font-size: 15px; line-height: 1.5; color: #4b5563;">Great news! Your custom pet stickers have been printed, precision cut, packed up, and shipped. They are officially on their way to you!</p>
        
        <div style="background-color: #FFFBE6; padding: 20px; border: 3px solid #000; border-radius: 12px; margin: 24px 0;">
            <p style="margin-top: 0; font-weight: 900; font-size: 16px; text-transform: uppercase; color: #EF6D55; border-bottom: 2px dashed #3E2A1B; padding-bottom: 8px;">Order TEST-001</p>
            <ul style="margin-bottom: 0; padding-left: 20px; font-weight: bold; line-height: 1.6; color: #121212;">
                <li>10x Die Cut Stickers</li>
            </ul>
        </div>
        
        <h3 style="text-transform: uppercase; font-size: 16px; font-weight: 900; margin-top: 24px; color: #121212;">Shipping Details:</h3>
        <div style="background-color: #f8fafc; padding: 15px; border: 2px solid #cbd5e1; border-radius: 8px; font-family: monospace; font-size: 14px; line-height: 1.5; color: #334155; font-weight: bold;">
            Rene<br>123 Fake St<br>Springfield, IL 62704
        </div>

        <p style="margin-top: 20px; font-size: 13px; color: #64748b; font-weight: bold;">
            💡 Note: Shipping times vary by location, but most orders arrive within 3-7 business days.
        </p>

        <div style="text-align: center; margin-top: 32px;">
            <a href="https://pawpeel.com" target="_blank" style="display: inline-block; background-color: #FFC107; color: #000000; text-decoration: none; padding: 14px 28px; font-size: 16px; font-weight: 900; text-transform: uppercase; border: 3px solid #000; border-radius: 12px; box-shadow: 3px 3px 0px 0px #000;">
                Visit Our Site 🐾
            </a>
        </div>
        
        <p style="margin-top: 30px; font-size: 13px; line-height: 1.5; color: #64748b; font-weight: bold; text-align: center;">
            Have questions about your tracking or delivery? Reply directly to this email or contact us at <a href="mailto:official@updates.pawpeel.com" style="color: #EF6D55; text-decoration: underline;">official@updates.pawpeel.com</a>.
        </p>
    </div>
    <div style="text-align: center; margin-top: 20px; color: #94a3b8; font-size: 12px; font-weight: bold;">
        <div style="margin-bottom: 10px;">
            <a href="https://www.tiktok.com/@pawpeel" style="color: #94a3b8; text-decoration: none; margin: 0 10px;">TikTok</a> |
            <a href="https://www.facebook.com/profile.php?id=61591732273791" style="color: #94a3b8; text-decoration: none; margin: 0 10px;">Facebook</a> |
            <a href="https://www.instagram.com/pawpeelstickers/" style="color: #94a3b8; text-decoration: none; margin: 0 10px;">Instagram</a>
        </div>
        <p>© 2026 PawPeel. All rights reserved. Keep Pawsing!</p>
    </div>
</div>
"""

def send_test_emails():
    try:
        res1 = resend.Emails.send({
            "from": "PawPeel <official@updates.pawpeel.com>",
            "to": email,
            "subject": "[TEST] Your PawPeel Order Confirmed!",
            "html": html_confirmed
        })
        print("Sent confirmation email:", res1)
        
        res2 = resend.Emails.send({
            "from": "PawPeel <official@updates.pawpeel.com>",
            "to": email,
            "subject": "[TEST] Your PawPeel Order Has Shipped!",
            "html": html_shipped
        })
        print("Sent shipped email:", res2)
    except Exception as e:
        print("Error sending emails:", e)

if __name__ == "__main__":
    send_test_emails()
