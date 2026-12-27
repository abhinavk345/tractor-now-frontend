
package com.sita.enterprises.TractorNow.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username}")
    private String senderEmail;

    public void sendEmail(String to, String subject, String body) {
        if (to == null || to.isBlank()) {
            log.warn("Email not sent: recipient email is missing.");
            return;
        }

        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(senderEmail);
            message.setTo(to);
            message.setSubject(subject);
            message.setText(body);

            mailSender.send(message);

            log.info("Email sent successfully to {}", to);
        } catch (Exception e) {
            // Email failure must not interrupt booking/payment processing.
            log.error("Failed to send email to {}: {}", to, e.getMessage());
        }
    }

    public void sendBookingRequestEmail(
            String ownerEmail,
            String ownerName,
            String bookingNumber,
            String equipmentName) {

        String subject = "New Booking Request - TractorNow";

        String body = "Hello " + ownerName + ",\n\n"
                + "You have received a new equipment booking request.\n\n"
                + "Booking Number: " + bookingNumber + "\n"
                + "Equipment: " + equipmentName + "\n\n"
                + "Please log in to TractorNow to review the booking.\n\n"
                + "Regards,\nTractorNow Team";

        sendEmail(ownerEmail, subject, body);
    }

    public void sendBookingConfirmationEmail(
            String farmerEmail,
            String farmerName,
            String bookingNumber,
            String equipmentName) {

        String subject = "Booking Confirmed - TractorNow";

        String body = "Hello " + farmerName + ",\n\n"
                + "Your equipment booking has been confirmed.\n\n"
                + "Booking Number: " + bookingNumber + "\n"
                + "Equipment: " + equipmentName + "\n\n"
                + "You can view your booking details by logging in to TractorNow.\n\n"
                + "Regards,\nTractorNow Team";

        sendEmail(farmerEmail, subject, body);
    }

    public void sendPaymentSuccessEmail(
            String recipientEmail,
            String recipientName,
            String bookingNumber,
            String amount,
            String transactionId) {

        String subject = "Payment Successful - TractorNow";

        String body = "Hello " + recipientName + ",\n\n"
                + "The payment for your booking has been successfully verified.\n\n"
                + "Booking Number: " + bookingNumber + "\n"
                + "Amount: " + amount + "\n"
                + "Transaction ID: " + transactionId + "\n\n"
                + "Thank you for using TractorNow.\n\n"
                + "Regards,\nTractorNow Team";

        sendEmail(recipientEmail, subject, body);
    }
}
