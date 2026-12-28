
package com.sita.enterprises.TractorNow.repository;

import com.sita.enterprises.TractorNow.entity.ConversationUserState;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ConversationUserStateRepository
        extends JpaRepository<ConversationUserState, Long> {

    Optional<ConversationUserState> findByConversationIdAndUserId(
            Long conversationId,
            Long userId
    );

    List<ConversationUserState> findByUserId(Long userId);

    boolean existsByConversationIdAndBlockedTrue(
            Long conversationId
    );
}
