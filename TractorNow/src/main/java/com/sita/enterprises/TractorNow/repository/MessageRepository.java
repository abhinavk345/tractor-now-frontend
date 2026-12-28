
package com.sita.enterprises.TractorNow.repository;

import com.sita.enterprises.TractorNow.entity.Message;
import com.sita.enterprises.TractorNow.enums.MessageStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

@Repository
public interface MessageRepository
        extends JpaRepository<Message, Long> {


    @Query("select count(m) from Message m where m.conversation.id = :conversationId")
    long countMessagesByConversationId(@Param("conversationId") Long conversationId);

    @Query("select count(m) from Message m " +
            "where m.conversation.id = :conversationId " +
            "and m.sender.id <> :currentUserId " +
            "and m.status <> :readStatus")
    long countUnreadMessages(
            @Param("conversationId") Long conversationId,
            @Param("currentUserId") Long currentUserId,
            @Param("readStatus") MessageStatus readStatus
    );

    List<Message> findByConversationIdOrderByCreatedAtAsc(
            Long conversationId
    );

    List<Message> findByConversationIdAndSenderIdOrderByCreatedAtAsc(
            Long conversationId,
            Long senderId
    );

    long countByConversationIdAndStatus(
            Long conversationId,
            MessageStatus status
    );

    List<Message> findByConversationIdAndStatus(
            Long conversationId,
            MessageStatus status
    );

    List<Message> findByIdInAndConversationId(
            List<Long> ids,
            Long conversationId
    );
}
